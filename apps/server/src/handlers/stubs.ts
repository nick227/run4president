// Stub handlers for every operationId not yet implemented. fastify-openapi-glue
// requires a named export for every operation in the spec at startup — a
// missing export is a hard startup error, which is exactly the safety net
// we want (04_FRONTEND_ARCHITECTURE.md "Shared mutation rule" territory:
// the contract exists in full even though the implementation is
// sequenced). Each of these returns 501 until its module's phase lands —
// see CLAUDE.md "Phase 2" for the sequencing (parties, debates, messaging,
// comments/reactions/follows, notifications, moderation, questions,
// endorsements, topics, media, search, drafts, positions, posts, elections,
// rankings all come after the Auth/Campaigns/Voting/River/Polls loop this
// phase proves out).
//
// Replacing a stub: delete its line here, add the real implementation to
// handlers/<module>.ts, and re-export it from handlers/index.ts.

function notImplemented(request: any, reply: any) {
  return reply.status(501).send({ error: 'Not implemented yet', code: 'TEMPORARILY_UNAVAILABLE' })
}

export const listPositions = notImplemented
export const upsertPosition = notImplemented
export const createPost = notImplemented
export const updatePost = notImplemented
export const deletePost = notImplemented
export const createMediaUpload = notImplemented
export const getMedia = notImplemented
export const completeMediaUpload = notImplemented
export const listTopics = notImplemented
export const getTopic = notImplemented
export const listQuestions = notImplemented
export const createQuestion = notImplemented
export const getQuestion = notImplemented
export const updateQuestionStatus = notImplemented
export const getRankings = notImplemented
export const listCampaignEndorsements = notImplemented
export const createEndorsement = notImplemented
export const revokeEndorsement = notImplemented
export const listComments = notImplemented
export const createComment = notImplemented
export const deleteComment = notImplemented
export const listReactions = notImplemented
export const createReaction = notImplemented
export const deleteReaction = notImplemented
export const listFollows = notImplemented
export const createFollow = notImplemented
export const deleteFollow = notImplemented
export const search = notImplemented
export const listDrafts = notImplemented
export const saveDraft = notImplemented
export const getDraft = notImplemented
export const discardDraft = notImplemented
