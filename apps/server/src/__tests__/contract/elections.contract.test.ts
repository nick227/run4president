// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run `pnpm test:generate` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()

describe('listElections', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /elections', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/elections',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listElections', 200, res.json())
  })
})

describe('getCurrentPresident', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /elections/current-president', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/elections/current-president',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getCurrentPresident', 200, res.json())
  })
})

describe('getElection', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /elections/{electionId}', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/elections/test-value',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getElection', 200, res.json())
  })
})

describe('listElectionCandidates', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /elections/{electionId}/candidates', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/elections/test-value/candidates',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('listElectionCandidates', 200, res.json())
  })
})

describe('castElectionBallot', () => {
  it('requires auth', async () => {
    const res = await app.inject({ method: 'POST', url: '/elections/test-value/ballots' })
    expect(res.statusCode).toBe(401)
  })

  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('POST /elections/{electionId}/ballots', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/elections/test-value/ballots',
      headers: asAuth(testUserId),
      payload: {"electionCandidateIds":["test-value"]},
      
    })
    expect(res.statusCode).toBe(201)
    await validateResponse('castElectionBallot', 201, res.json())
  })
})

describe('getElectionResults', () => {
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('GET /elections/{electionId}/results', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/elections/test-value/results',
      
    })
    expect(res.statusCode).toBe(200)
    await validateResponse('getElectionResults', 200, res.json())
  })
})
