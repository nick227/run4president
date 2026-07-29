export type AppUser = {
  id: string
  email: string
  role: 'MEMBER' | 'MODERATOR' | 'ADMIN'
  campaignId?: string | null
  campaignHandle?: string | null
}
