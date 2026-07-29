import type { FormConfig } from '@/presentation/surfaces/form/form.types'
import {
  createCandidateSchema,
  type CreateCandidateInput,
} from '@/domain/entities/candidate/candidate.schema'

export function buildCreateCandidateFormConfig(): FormConfig<CreateCandidateInput> {
  return {
    mode: 'create',
    title: 'Create campaign',
    description: 'Choose a unique handle to open headquarters.',
    submitLabel: 'Continue',
    schema: createCandidateSchema,
    sections: [
      {
        id: 'identity',
        description:
          'Handle is your unique @address (urls and mentions). Display name is what voters see — leave blank to use your handle.',
        fields: [
          {
            name: 'handle',
            label: 'Handle',
            type: 'text',
            required: true,
            voice: false,
            placeholder: 'your-name',
          },
          {
            name: 'publicName',
            label: 'Display name',
            type: 'text',
            required: false,
            voice: true,
            placeholder: 'Optional — defaults to your handle',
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
    ],
  }
}
