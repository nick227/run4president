import type { ReactNode } from 'react'
import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import type { Election } from '@/domain/entities/election/election.model'
import { Badge } from '@/presentation/ui/layout/Badge'

const KIND_LABEL: Record<Election['kind'], string> = {
  PRESIDENTIAL_RANKING: 'Presidential term',
  PARTY_LEADERSHIP: 'Party leadership election',
}

function statusTone(status: Election['status']): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'OPEN') return 'success'
  if (status === 'SCHEDULED') return 'warning'
  return 'muted'
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}

export function buildElectionDetailRecordConfig(election: Election, resultsSection: ReactNode): RecordConfig {
  return {
    variant: 'public',
    title: KIND_LABEL[election.kind],
    subtitle: `${formatDate(election.windowStart)} – ${formatDate(election.windowEnd)}`,
    headerActions: <Badge tone={statusTone(election.status)}>{election.status}</Badge>,
    sections: [
      {
        id: 'metrics',
        title: 'Methodology',
        content: (
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li>Result state: {election.resultState.replaceAll('_', ' ').toLowerCase()}</li>
            <li>Methodology version: {election.methodologyVersion ?? 'unversioned'}</li>
            {election.kind === 'PRESIDENTIAL_RANKING' ? (
              <li>Tally source: continuous presidential voting within this term's window</li>
            ) : (
              <li>Tally source: one ballot per eligible party member</li>
            )}
          </ul>
        ),
      },
      {
        id: 'participants',
        title: 'Participants',
        content: resultsSection,
      },
    ],
  }
}
