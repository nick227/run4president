import { useEffect, type ReactNode } from 'react'
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
} from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { ZodType } from 'zod'
import { Input } from './Input'
import { Textarea } from './Textarea'
import { Button } from './Button'
import { cn } from '@/presentation/ui/cn'

export type FieldConfig = {
  name: string
  label: string
  type: 'text' | 'email' | 'password' | 'textarea' | 'url' | 'tel' | 'number' | 'datetime-local'
  placeholder?: string
  voice?: boolean
  required?: boolean
  rows?: number
}

export type FieldSection = {
  id: string
  title?: string
  description?: string
  fields: FieldConfig[]
}

interface FormProps<T extends FieldValues> {
  fields?: FieldConfig[]
  sections?: FieldSection[]
  schema: ZodType<T>
  onSubmit: (data: T) => Promise<void> | void
  submitLabel?: string
  /** When set, Continue (or other external) buttons can submit via `form={id}`. */
  id?: string
  /** Hide the built-in submit button — used when a Flow owns the primary action. */
  hideSubmit?: boolean
  /** Rendered inside the form, above the submit button. */
  beforeSubmit?: ReactNode
  defaultValues?: DefaultValues<T>
  isLoading?: boolean
  className?: string
  /** Fires on every keystroke — for a live preview that mirrors form state. */
  onValuesChange?: (values: Partial<T>) => void
}

export function Form<T extends FieldValues>({
  fields,
  sections,
  schema,
  onSubmit,
  submitLabel = 'Submit',
  id,
  hideSubmit = false,
  beforeSubmit,
  defaultValues,
  isLoading = false,
  className,
  onValuesChange,
}: FormProps<T>) {
  const resolvedSections: FieldSection[] =
    sections ??
    (fields
      ? [{ id: 'default', fields }]
      : [])

  const allFields = resolvedSections.flatMap((section) => section.fields)

  function normalizeSubmitData(data: T) {
    const optionalFields = new Set(
      allFields.filter((field) => !field.required).map((field) => field.name),
    )
    return Object.fromEntries(
      Object.entries(data).filter(([key, value]) => !(optionalFields.has(key) && value === '')),
    ) as T
  }

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<T>({
    resolver: zodResolver(schema),
    defaultValues,
  })

  useEffect(() => {
    if (!onValuesChange) return
    const subscription = watch((values) => onValuesChange(values as Partial<T>))
    return () => subscription.unsubscribe()
  }, [watch, onValuesChange])

  return (
    <form
      id={id}
      onSubmit={handleSubmit((data) => onSubmit(normalizeSubmitData(data)))}
      className={cn('flex flex-col gap-6', className)}
    >
      {resolvedSections.map((section) => (
        <div key={section.id} className="flex flex-col gap-4">
          {(section.title || section.description) && (
            <div className="space-y-1">
              {section.title ? <h2 className="text-sm font-medium">{section.title}</h2> : null}
              {section.description ? (
                <p className="text-xs text-muted-foreground">{section.description}</p>
              ) : null}
            </div>
          )}

          {section.fields.map((field) => {
            const id = `field-${field.name}`
            const errorId = `${id}-error`
            const name = field.name as Path<T>
            const error = errors[name]
            return (
              <div key={field.name} className="flex flex-col gap-1.5">
                <label htmlFor={id} className="text-sm font-medium">
                  {field.label}
                  {field.required && <span className="text-destructive ml-0.5">*</span>}
                </label>

                {field.type === 'textarea' ? (
                  <Textarea
                    {...register(name)}
                    id={id}
                    placeholder={field.placeholder}
                    rows={field.rows ?? 4}
                    voice={field.voice}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? errorId : undefined}
                    onVoiceResult={(t) => setValue(name, t as T[Path<T>], { shouldValidate: true })}
                  />
                ) : (
                  <Input
                    {...register(name)}
                    id={id}
                    type={field.type}
                    placeholder={field.placeholder}
                    voice={field.voice}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? errorId : undefined}
                    onVoiceResult={(t) => setValue(name, t as T[Path<T>], { shouldValidate: true })}
                  />
                )}

                {error?.message ? (
                  <p id={errorId} role="alert" className="text-xs text-destructive">
                    {String(error.message)}
                  </p>
                ) : null}
              </div>
            )
          })}
        </div>
      ))}

      {beforeSubmit}

      {hideSubmit ? null : (
        <Button type="submit" size="lg" loading={isSubmitting || isLoading} className="primary-action">
          {submitLabel}
        </Button>
      )}
    </form>
  )
}
