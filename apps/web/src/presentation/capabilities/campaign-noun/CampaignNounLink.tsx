import { useCandidateQuery } from '@/application/queries/candidate.queries'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'

/** Resolves a campaign id to a linked candidate name. */
export function CampaignNounLink({
  campaignId,
  className,
  fallback = 'Candidate',
}: {
  campaignId: string
  className?: string
  fallback?: string
}) {
  const query = useCandidateQuery(campaignId)
  const name = query.data?.data?.publicName ?? fallback
  return (
    <NounLink
      to={query.data?.data?.handle ? candidateProfilePath(query.data.data.handle) : `/campaigns/${campaignId}`}
      className={className}
    >
      {query.isLoading ? fallback : name}
    </NounLink>
  )
}
