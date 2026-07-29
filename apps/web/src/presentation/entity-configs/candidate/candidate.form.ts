import type { FormConfig } from '@/presentation/surfaces/form/form.types'
import {
  createCandidateSchema,
  type CreateCandidateInput,
} from '@/domain/entities/candidate/candidate.schema'

export function buildCreateCandidateFormConfig(): FormConfig<CreateCandidateInput> {
  return {
    mode: 'create',
    title: 'Create campaign',
    description: 'Choose a handle and public name to open headquarters.',
    submitLabel: 'Create campaign',
    schema: createCandidateSchema,
    sections: [
      {
        id: 'identity',
        fields: [
          { name: 'handle', label: 'Handle', type: 'text', required: true, voice: false },
          { name: 'publicName', label: 'Public name', type: 'text', required: true, voice: true },
          { name: 'location', label: 'Location', type: 'text', required: false, voice: false },
        ],
      },
    ],
  }
}
