import { z } from 'zod'

export const createCandidateSchema = z.object({
  handle: z
    .string()
    .min(3)
    .max(40)
    .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, numbers, and hyphens'),
  publicName: z.string().min(1).max(100),
  location: z.string().max(120).optional(),
})

export const updateCandidateSchema = z.object({
  publicName: z.string().min(1).max(100).optional(),
  statement: z.string().max(4000).optional(),
  slogan: z.string().max(140).optional(),
  location: z.string().max(120).optional(),
  version: z.number().int(),
})

export type CreateCandidateInput = z.infer<typeof createCandidateSchema>
export type UpdateCandidateInput = z.infer<typeof updateCandidateSchema>
