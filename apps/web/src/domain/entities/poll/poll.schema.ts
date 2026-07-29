import { z } from 'zod'

export const pollAnswerSchema = z.object({
  valueJson: z.unknown(),
  requestId: z.string().optional(),
})

export type PollAnswerInput = z.infer<typeof pollAnswerSchema>
