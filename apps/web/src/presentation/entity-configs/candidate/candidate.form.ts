import type { FormConfig } from '@/presentation/surfaces/form/form.types'
import {
  launchCampaignFormSchema,
  type LaunchCampaignFormInput,
} from '@/domain/entities/candidate/candidate.schema'

export function buildLaunchCampaignFormConfig(): FormConfig<LaunchCampaignFormInput> {
  return {
    mode: 'create',
    title: 'Create campaign',
    description: 'Tell voters who you are. You can refine details anytime from your headquarters.',
    submitLabel: 'Create campaign',
    schema: launchCampaignFormSchema,
    sections: [
      {
        id: 'identity',
        fields: [
          {
            name: 'publicName',
            label: 'Your name',
            type: 'text',
            required: true,
            voice: true,
            placeholder: 'Name voters will see',
          },
          {
            name: 'location',
            label: 'Location',
            type: 'text',
            required: false,
            voice: false,
          },
        ],
      },
      {
        id: 'platform',
        title: 'Platform',
        fields: [
          {
            name: 'slogan',
            label: 'Slogan',
            type: 'text',
            required: false,
            voice: true,
            placeholder: 'Optional short tagline',
          },
          {
            name: 'statement',
            label: 'Statement',
            type: 'textarea',
            required: false,
            voice: true,
            rows: 5,
            placeholder: 'Optional platform statement',
          },
        ],
      },
    ],
  }
}
