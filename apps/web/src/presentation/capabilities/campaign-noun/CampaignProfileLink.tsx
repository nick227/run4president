import type { ComponentProps, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useCandidateQuery } from '@/application/queries/candidate.queries'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'

export function CampaignProfileLink({ campaignId, children, ...props }: {
  campaignId: string
  children: ReactNode
} & Omit<ComponentProps<typeof Link>, 'to'>) {
  const query = useCandidateQuery(campaignId)
  const handle = query.data?.data?.handle
  return <Link to={handle ? candidateProfilePath(handle) : `/campaigns/${campaignId}`} {...props}>{children}</Link>
}
