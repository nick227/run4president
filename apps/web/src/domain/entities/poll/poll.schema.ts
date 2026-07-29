import { z } from 'zod'

export const pollAnswerSchema = z.object({
  valueJson: z.unknown(),
  requestId: z.string().optional(),
})

export type PollAnswerInput = z.infer<typeof pollAnswerSchema>

export const createPollFormSchema = z.object({
  question: z.string().trim().min(1, 'Question is required').max(500),
  description: z.string().max(300).optional(),
})

export type CreatePollFormInput = z.infer<typeof createPollFormSchema>
