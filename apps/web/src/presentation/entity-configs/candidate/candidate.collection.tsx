import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { CandidateSummary } from '@/domain/entities/candidate/candidate.model'
import { CandidateIdentityBlock } from '@/presentation/capabilities/candidate-identity/CandidateIdentityBlock'
import { PartyNounLink } from '@/presentation/capabilities/party-noun/PartyNounLink'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'

export function buildCandidateCollectionConfig(): CollectionConfig<CandidateSummary> {
  return {
    variant: 'directory',
    title: 'Candidates',
    description: 'Browse profile and cast your vote.',
    emptyTitle: 'No candidates yet',
    emptyDescription: 'Campaigns will appear here once launched.',
    getItemKey: (item) => item.id,
    renderItem: ({ item }) => (
      <article className="directory-row">
        <div className="directory-body">
          <CandidateIdentityBlock
            name={item.publicName}
            handle={item.handle}
            status={item.status}
            verificationStatus={item.verificationStatus}
            portraitUrl={item.portraitMediaUrl}
            location={item.location}
            nameHref={candidateProfilePath(item.handle)}
            showParty={false}
            size="sm"
          />
          <p className="directory-meta pl-14">
            {item.currentPartyId ? (
              <>
                Party: <PartyNounLink partyId={item.currentPartyId} className="text-xs" />
              </>
            ) : (
              'Independent'
            )}
          </p>
          {item.slogan ? (
            <p className="directory-description pl-14">{item.slogan}</p>
          ) : null}
        </div>
      </article>
    ),
  }
}
