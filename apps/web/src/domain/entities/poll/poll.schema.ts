import { z } from 'zod'

export const pollAnswerSchema = z.object({
  valueJson: z.unknown(),
  requestId: z.string().optional(),
})

export type PollAnswerInput = z.infer<typeof pollAnswerSchema>

export const createPollFormSchema = z.object({
  purpose: z.string().max(2000).optional(),
})

export type CreatePollFormInput = z.infer<typeof createPollFormSchema>
