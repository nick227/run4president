import type { FormConfig } from '@/presentation/surfaces/form/form.types'
import { createPollFormSchema, type CreatePollFormInput } from '@/domain/entities/poll/poll.schema'

export function buildCreatePollFormConfig(): FormConfig<CreatePollFormInput> {
  return {
    mode: 'create',
    title: 'Create poll',
    description: 'Ask a simple question. Choose a poll type and add your answers below.',
    submitLabel: 'Publish poll',
    schema: createPollFormSchema,
    sections: [
      {
        id: 'question',
        fields: [
          {
            name: 'question',
            label: 'Question',
            type: 'text',
            required: true,
            voice: true,
            placeholder: 'What do you want to ask?',
          },
          {
            name: 'description',
            label: 'Description',
            type: 'textarea',
            required: false,
            voice: true,
            rows: 2,
            placeholder: 'Optional short description',
          },
        ],
      },
    ],
  }
}
