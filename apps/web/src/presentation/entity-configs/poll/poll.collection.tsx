import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { PollSummary } from '@/domain/entities/poll/poll.model'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { PollDirectoryCard } from '@/presentation/capabilities/polls/PollDirectoryCard'
import { routePath } from '@/app/routing/routeManifest'

export function buildPollCollectionConfig(): CollectionConfig<PollSummary> {
  return {
    variant: 'directory',
    title: 'Polls',
    description: 'Have your say, compare the results, and revisit your answers.',
    headerAction: <ActionLink className="whitespace-nowrap" to={routePath('vote.poll.create')}>Create poll</ActionLink>,
    emptyTitle: 'No polls yet',
    emptyDescription: 'Published polls will appear here.',
    getItemKey: (item) => item.id,
    renderItem: ({ item }) => <PollDirectoryCard poll={item} />,
  }
}
