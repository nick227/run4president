import type { ReactNode } from 'react'
import type { RecordConfig, RecordSectionConfig } from '@/presentation/surfaces/record/record.types'
import type { Candidate } from '@/domain/entities/candidate/candidate.model'
import { CandidateIdentityBlock } from '@/presentation/capabilities/candidate-identity/CandidateIdentityBlock'

export function buildCandidateRecordConfig(opts: {
  candidate: Candidate
  variant: RecordConfig['variant']
  voteAction?: ReactNode
  launchAction?: ReactNode
  partyLabel?: string | null
  statementSection?: ReactNode
  extraSections?: RecordSectionConfig[]
}): RecordConfig {
  const sections: RecordSectionConfig[] = [
    {
      id: 'case',
      title: 'Campaign case',
      content: opts.statementSection ?? (
        <p className="text-sm whitespace-pre-wrap">
          {opts.candidate.statement || 'No campaign statement published yet.'}
        </p>
      ),
    },
    ...(opts.extraSections ?? []),
  ]

  // One primary vote placement — full-width under identity (mobile-first),
  // not duplicated in a second decision section.
  return {
    variant: opts.variant,
    title: opts.candidate.publicName,
    hero: (
      <div className="space-y-5">
        <CandidateIdentityBlock
          name={opts.candidate.publicName}
          handle={opts.candidate.handle}
          status={opts.candidate.status}
          verificationStatus={opts.candidate.verificationStatus}
          portraitUrl={opts.candidate.portraitMediaUrl}
          location={opts.candidate.location}
          partyLabel={opts.partyLabel}
          size="lg"
        />
        {opts.candidate.slogan ? (
          <p className="text-base italic text-muted-foreground border-l-2 border-primary pl-3">
            &ldquo;{opts.candidate.slogan}&rdquo;
          </p>
        ) : null}
        {(opts.voteAction || opts.launchAction) && (
          <div className="flex flex-col gap-2 pt-1">
            {opts.voteAction}
            {opts.launchAction}
          </div>
        )}
      </div>
    ),
    sections,
  }
}
