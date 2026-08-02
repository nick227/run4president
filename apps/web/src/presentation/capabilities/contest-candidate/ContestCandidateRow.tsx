import type { ContestOption } from '@/domain/entities/contest/contest.model'
import { CampaignNounLink } from '@/presentation/capabilities/campaign-noun/CampaignNounLink'
import { Badge } from '@/presentation/ui/layout/Badge'
import { Button } from '@/presentation/ui/forms/Button'

export function ContestCandidateRow({ option, selected, canSelect, onSelect, actions }: {
  option: ContestOption
  selected?: boolean
  canSelect?: boolean
  onSelect?: () => void
  actions?: React.ReactNode
}) {
  const eligible = option.admissionStatus === 'ELIGIBLE' && ['ACCEPTED', 'NOT_REQUIRED'].includes(option.consentStatus)
  return (
    <article className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        {option.campaignId ? <CampaignNounLink campaignId={option.campaignId} className="font-semibold" /> : <p className="font-semibold">{option.label}</p>}
        <div className="flex flex-wrap gap-2">
          <Badge tone={eligible ? 'success' : 'muted'}>{option.admissionStatus.replaceAll('_', ' ')}</Badge>
          {!['ACCEPTED', 'NOT_REQUIRED'].includes(option.consentStatus) ? <Badge tone="warning">{option.consentStatus.replaceAll('_', ' ')}</Badge> : null}
        </div>
        {option.description ? <p className="text-sm text-muted-foreground">{option.description}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {actions}
        {canSelect ? <Button variant={selected ? 'default' : 'outline'} onClick={onSelect}>{selected ? 'Selected' : 'Select'}</Button> : null}
      </div>
    </article>
  )
}
