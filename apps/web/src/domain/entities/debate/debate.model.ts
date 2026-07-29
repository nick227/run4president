export type Debate = {
  id: string
  format: string
  status: string
  startAt?: string | null
  topicId?: string | null
  participants: Array<{ campaignId: string; status: string; publicName?: string }>
  version: number
}
