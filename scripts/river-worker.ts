import 'dotenv/config'
import { RiverWorker } from '../apps/server/src/workers/RiverWorker'
import { enqueueDebateRebuildSnapshots } from '../apps/server/src/services/DebateService'
import { enqueueContestRebuildSnapshots } from '../apps/server/src/services/ContestRiverProjection'

async function main() {
  const worker = new RiverWorker()
  const command = process.argv[2] ?? 'drain'
  const entityIds = process.argv.slice(3)

  if (command === 'rebuild-posts') {
    console.log(await worker.rebuildPosts(entityIds.length ? entityIds : undefined))
  } else if (command === 'rebuild-polls') {
    console.log(await worker.rebuild({ entityType: 'Poll', entityIds: entityIds.length ? entityIds : undefined }))
  } else if (command === 'rebuild-debates') {
    const scope = entityIds.length ? entityIds : undefined
    await enqueueDebateRebuildSnapshots(scope)
    console.log(await worker.rebuild({ entityType: 'Debate', entityIds: scope }))
  } else if (command === 'rebuild-contests') {
    const scope = entityIds.length ? entityIds : undefined
    await enqueueContestRebuildSnapshots(scope)
    console.log(await worker.rebuild({ entityType: 'Contest', entityIds: scope }))
  } else if (
    command === 'replay-failures'
    || command === 'replay-poll-failures'
    || command === 'replay-debate-failures'
    || command === 'replay-contest-failures'
  ) {
    await worker.replayFailures({
      entityType: command === 'replay-poll-failures'
        ? 'Poll'
        : command === 'replay-debate-failures'
          ? 'Debate'
          : command === 'replay-contest-failures'
            ? 'Contest'
            : 'Post',
      entityIds: entityIds.length ? entityIds : undefined,
    })
    console.log(await worker.drain())
  } else if (command === 'watch') {
    worker.startPolling()
    console.log('River worker polling')
  } else {
    console.log(await worker.drain())
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
