import type { FormConfig } from '@/presentation/surfaces/form/form.types'
import { createPollFormSchema, type CreatePollFormInput } from '@/domain/entities/poll/poll.schema'

export function buildCreatePollFormConfig(): FormConfig<CreatePollFormInput> {
  return {
    mode: 'create',
    title: 'Create poll',
    description: 'Ask voters where they stand. Pick one or more questions from the question bank below.',
    submitLabel: 'Create poll',
    schema: createPollFormSchema,
    sections: [
      {
        id: 'purpose',
        fields: [
          {
            name: 'purpose',
            label: 'Purpose',
            type: 'textarea',
            required: false,
            voice: true,
            rows: 3,
            placeholder: 'What is this poll about? (optional)',
          },
        ],
      },
    ],
  }
}
