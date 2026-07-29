import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { CandidateSummary } from '@/domain/entities/candidate/candidate.model'
import { CandidateIdentityBlock } from '@/presentation/capabilities/candidate-identity/CandidateIdentityBlock'
import { PartyNounLink } from '@/presentation/capabilities/party-noun/PartyNounLink'

export function buildCandidateCollectionConfig(): CollectionConfig<CandidateSummary> {
  return {
    variant: 'directory',
    title: 'Candidates',
    description: 'Browse campaign headquarters and cast your vote.',
    emptyTitle: 'No candidates yet',
    emptyDescription: 'Campaigns will appear here once launched.',
    getItemKey: (item) => item.id,
    renderItem: ({ item }) => (
      <article className="py-1">
        <CandidateIdentityBlock
          name={item.publicName}
          handle={item.handle}
          status={item.status}
          verificationStatus={item.verificationStatus}
          portraitUrl={item.portraitMediaUrl}
          location={item.location}
          nameHref={`/campaigns/${item.id}`}
          showParty={false}
          size="sm"
        />
        <p className="mt-1.5 pl-14 text-sm text-muted-foreground">
          {item.currentPartyId ? (
            <>
              Party: <PartyNounLink partyId={item.currentPartyId} className="text-sm" />
            </>
          ) : (
            'Independent'
          )}
        </p>
        {item.slogan ? (
          <p className="mt-1 text-sm text-muted-foreground pl-14">{item.slogan}</p>
        ) : null}
      </article>
    ),
  }
}
