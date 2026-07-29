import { db } from '../../src/client'
import type { SeededUser } from './users'
import { daysAgo, faker, pickN } from './data'

async function postMessage(channelId: string, senderId: string, body: string, createdAt: Date) {
  const channel = await db.messageChannel.update({
    where: { id: channelId },
    data: { nextSequence: { increment: 1 } },
  })
  const sequence = channel.nextSequence - BigInt(1)
  return db.message.create({
    data: { channelId, senderId, sequence, body, status: 'SENT', createdAt },
  })
}

function directKeyFor(userIdA: string, userIdB: string) {
  return [userIdA, userIdB].sort().join(':')
}

export async function seedConversations(users: SeededUser[]) {
  const pairs: Array<[SeededUser, SeededUser]> = []
  const pool = users.filter((u) => u.role === 'MEMBER')
  const used = new Set<string>()
  while (pairs.length < 4 && used.size < pool.length - 1) {
    const [x, y] = pickN(pool, 2)
    if (!x || !y || x.id === y.id) continue
    const key = directKeyFor(x.id, y.id)
    if (used.has(key)) continue
    used.add(key)
    pairs.push([x, y])
  }

  let conversationCount = 0
  let messageCount = 0

  for (let pairIndex = 0; pairIndex < pairs.length; pairIndex++) {
    const [userA, userB] = pairs[pairIndex]!
    const channel = await db.messageChannel.create({ data: { type: 'CONVERSATION' } })
    const conversation = await db.conversation.create({
      data: {
        channelId: channel.id,
        isGroup: false,
        directKey: directKeyFor(userA.id, userB.id),
        participants: {
          create: [
            { userId: userA.id, requestState: 'INVITER' },
            { userId: userB.id, requestState: 'ACCEPTED' },
          ],
        },
      },
    })
    conversationCount++

    const exchangeLength = faker.number.int({ min: 3, max: 7 })
    let t = daysAgo(faker.number.int({ min: 1, max: 20 }))
    let lastSeq = BigInt(0)
    for (let i = 0; i < exchangeLength; i++) {
      const sender = i % 2 === 0 ? userA : userB
      t = new Date(t.getTime() + faker.number.int({ min: 5, max: 400 }) * 60_000)
      const message = await postMessage(channel.id, sender.id, faker.lorem.sentence(), t)
      lastSeq = message.sequence
      messageCount++
    }

    // Recipient (userB) has read everything except the seed leaves one
    // conversation with an unread tail for realism.
    const recipientReadUpTo = pairIndex === 0 ? lastSeq - BigInt(1) : lastSeq
    await db.conversationParticipant.updateMany({
      where: { conversationId: conversation.id, userId: userB.id },
      data: { lastReadSequence: recipientReadUpTo, unreadCount: recipientReadUpTo < lastSeq ? 1 : 0 },
    })
    await db.conversationParticipant.updateMany({
      where: { conversationId: conversation.id, userId: userA.id },
      data: { lastReadSequence: lastSeq, unreadCount: 0 },
    })
  }

  console.log(`  ✓ ${conversationCount} conversations, ${messageCount} messages`)
}
