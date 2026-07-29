import type { FieldValues } from 'react-hook-form'
import { Form } from '@/presentation/ui/forms/Form'
import type { FormSurfaceProps } from './form.types'

export function FormSurface<T extends FieldValues>({
  config,
  onSubmit,
  isLoading,
  footer,
  formId,
  hideSubmit,
  onValuesChange,
}: FormSurfaceProps<T>) {
  return (
    <div className="space-y-4">
      {config.title ? <h1 className="h1">{config.title}</h1> : null}
      {config.description ? <p className="text-sm text-muted-foreground">{config.description}</p> : null}

      <Form<T>
        id={formId}
        hideSubmit={hideSubmit}
        beforeSubmit={footer}
        sections={config.sections}
        schema={config.schema}
        onSubmit={onSubmit}
        submitLabel={config.submitLabel}
        defaultValues={config.defaultValues}
        isLoading={isLoading}
        onValuesChange={onValuesChange}
      />
    </div>
  )
}
