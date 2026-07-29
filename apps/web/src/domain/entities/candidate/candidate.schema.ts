import { z } from 'zod'

/** Single-page launch form — name is the only required field. */
export const launchCampaignFormSchema = z.object({
  publicName: z.string().min(1, 'Enter your name').max(100),
  location: z.string().max(120).optional(),
  slogan: z.string().max(140).optional(),
  statement: z.string().max(4000).optional(),
})

export const updateCandidateSchema = z.object({
  publicName: z.string().min(1).max(100).optional(),
  statement: z.string().max(4000).optional(),
  slogan: z.string().max(140).optional(),
  location: z.string().max(120).optional(),
  version: z.number().int(),
})

export type LaunchCampaignFormInput = z.infer<typeof launchCampaignFormSchema>
export type UpdateCandidateInput = z.infer<typeof updateCandidateSchema>
