import type { ReactNode } from 'react'
import type { DefaultValues, FieldValues } from 'react-hook-form'
import type { FieldConfig } from '@/presentation/ui/forms/Form'
import type { ZodType } from 'zod'

export type FormMode =
  | 'create'
  | 'edit'
  | 'compact'
  | 'inline'
  | 'settings'
  | 'admin'
  | 'overlay'

export type FormSectionConfig = {
  id: string
  title?: string
  description?: string
  fields: FieldConfig[]
}

export type FormConfig<T extends FieldValues> = {
  mode: FormMode
  title?: string
  description?: string
  sections: FormSectionConfig[]
  schema: ZodType<T>
  submitLabel: string
  defaultValues?: DefaultValues<T>
}

export type FormSurfaceProps<T extends FieldValues> = {
  config: FormConfig<T>
  onSubmit: (data: T) => Promise<void> | void
  isLoading?: boolean
  footer?: ReactNode
  /** Associates an external submit control via HTML `form={id}`. */
  formId?: string
  /** Hide Form's own submit — Flow Continue owns the action. */
  hideSubmit?: boolean
  /** Fires on every keystroke — for a live preview that mirrors form state. */
  onValuesChange?: (values: Partial<T>) => void
}
