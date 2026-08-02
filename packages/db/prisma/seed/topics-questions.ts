import { db } from '../../src/client'
import { BLOG_CATEGORIES, QUESTIONS, TOPICS } from './data'

export async function seedTopicsAndQuestions() {
  const topics: Record<string, Awaited<ReturnType<typeof db.topic.create>>> = {}
  for (const t of TOPICS) {
    topics[t.slug] = await db.topic.create({ data: t })
  }
  const blogCategoryGroup = await db.topic.create({
    data: {
      slug: 'blog-categories',
      name: 'Blog categories',
      description: 'Protected category taxonomy for long-form stories.',
    },
  })
  topics[blogCategoryGroup.slug] = blogCategoryGroup
  for (const category of BLOG_CATEGORIES) {
    topics[category.slug] = await db.topic.create({
      data: { ...category, parentId: blogCategoryGroup.id },
    })
  }
  const contestCategoryGroup = await db.topic.create({
    data: {
      slug: 'contest-categories',
      name: 'Election categories',
      description: 'Discovery taxonomy for office elections, preference contests, awards, and rankings.',
    },
  })
  topics[contestCategoryGroup.slug] = contestCategoryGroup
  for (const category of [
    { slug: 'elections-politics', name: 'Politics & Government', description: 'Leadership, representation, policy, and civic offices.' },
    { slug: 'elections-music', name: 'Music', description: 'Songs, albums, artists, performances, and eras.' },
    { slug: 'elections-film-tv', name: 'Film & Television', description: 'Films, series, performances, and screen culture.' },
    { slug: 'elections-sports', name: 'Sports', description: 'Teams, athletes, moments, and competitions.' },
    { slug: 'elections-books', name: 'Books & Ideas', description: 'Books, authors, arguments, and intellectual history.' },
    { slug: 'elections-food', name: 'Food & Drink', description: 'Dishes, restaurants, ingredients, and culinary preferences.' },
    { slug: 'elections-places', name: 'Places & Travel', description: 'Cities, landmarks, destinations, and public spaces.' },
    { slug: 'elections-technology', name: 'Technology & Products', description: 'Tools, products, inventions, and digital culture.' },
    { slug: 'elections-community', name: 'Community & Culture', description: 'Local choices, shared culture, and community recognition.' },
  ]) {
    topics[category.slug] = await db.topic.create({ data: { ...category, parentId: contestCategoryGroup.id } })
  }

  // code -> version -> created row, so a later version can link
  // previousVersionId to an earlier version of the same code.
  const byCode = new Map<string, Map<number, Awaited<ReturnType<typeof db.question.create>>>>()
  const questions: Awaited<ReturnType<typeof db.question.create>>[] = []

  for (const q of QUESTIONS) {
    const priorVersions = byCode.get(q.code)
    const previousVersion = priorVersions
      ? [...priorVersions.entries()].sort((a, b) => b[0] - a[0])[0]?.[1]
      : undefined

    const created = await db.question.create({
      data: {
        code: q.code,
        version: q.version,
        wording: q.wording,
        answerType: q.answerType,
        optionsJson: q.optionsJson as never,
        topicId: topics[q.topicSlug]!.id,
        status: q.status,
        previousVersionId: previousVersion?.id,
        usageCount: 0,
      },
    })

    if (!byCode.has(q.code)) byCode.set(q.code, new Map())
    byCode.get(q.code)!.set(q.version, created)
    questions.push(created)
  }

  console.log(`  ✓ ${Object.keys(topics).length} topics, ${questions.length} questions`)
  return { topics, questions }
}
