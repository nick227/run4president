import type { FastifyInstance } from 'fastify'
import { expect } from 'vitest'

type ReadExpectation = {
  id: string
  inAnonymousCollection: boolean
  anonymousDetailStatus: number
  authenticatedDetailStatus?: number
}

export async function expectPublicReadMatrix(input: {
  app: FastifyInstance
  collectionUrl: string
  detailUrl: (id: string) => string
  records: ReadExpectation[]
  authenticatedHeaders?: Record<string, string>
}) {
  const collection = await input.app.inject({ method: 'GET', url: input.collectionUrl })
  expect(collection.statusCode, collection.body).toBe(200)
  const collectionIds = collection.json().data.map((item: { id: string }) => item.id)

  for (const record of input.records) {
    if (record.inAnonymousCollection) expect(collectionIds).toContain(record.id)
    else expect(collectionIds).not.toContain(record.id)

    const anonymousDetail = await input.app.inject({ method: 'GET', url: input.detailUrl(record.id) })
    expect(anonymousDetail.statusCode, anonymousDetail.body).toBe(record.anonymousDetailStatus)

    if (record.authenticatedDetailStatus !== undefined) {
      const authenticatedDetail = await input.app.inject({
        method: 'GET',
        url: input.detailUrl(record.id),
        headers: input.authenticatedHeaders,
      })
      expect(authenticatedDetail.statusCode, authenticatedDetail.body).toBe(record.authenticatedDetailStatus)
    }
  }
}
