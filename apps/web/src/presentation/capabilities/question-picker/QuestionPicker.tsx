import { useState } from 'react'
import { useQuestionBankQuery, mapQuestionBankItem } from '@/application/queries/poll.queries'
import { Button } from '@/presentation/ui/forms/Button'
import { Input } from '@/presentation/ui/forms/Input'
import { Skeleton } from '@/presentation/ui/feedback/Skeleton'
import { Badge } from '@/presentation/ui/layout/Badge'

type Props = {
  selectedIds: string[]
  onChange: (ids: string[]) => void
}

export function QuestionPicker({ selectedIds, onChange }: Props) {
  const [search, setSearch] = useState('')
  const query = useQuestionBankQuery(search.trim() ? { q: search.trim() } : undefined)
  const questions = (query.data?.data ?? []).map(mapQuestionBankItem)

  function toggle(id: string) {
    onChange(selectedIds.includes(id) ? selectedIds.filter((i) => i !== id) : [...selectedIds, id])
  }

  return (
    <div className="space-y-3">
      <Input
        placeholder="Search the question bank"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search questions"
      />

      {query.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : query.error ? (
        <p className="text-sm text-destructive">Could not load questions.</p>
      ) : questions.length === 0 ? (
        <p className="text-sm text-muted-foreground">No questions found.</p>
      ) : (
        <div className="flex flex-col gap-2" role="group" aria-label="Poll questions">
          {questions.map((question) => {
            const selected = selectedIds.includes(question.id)
            return (
              <Button
                key={question.id}
                type="button"
                variant={selected ? 'default' : 'outline'}
                aria-pressed={selected}
                className="h-auto justify-start gap-2 whitespace-normal px-4 py-3 text-left primary-action"
                onClick={() => toggle(question.id)}
              >
                <span className="flex-1">{question.wording}</span>
                <Badge tone="muted" className="shrink-0">{question.answerType.replace('_', ' ')}</Badge>
              </Button>
            )
          })}
        </div>
      )}

      <p className="micro" aria-live="polite">
        {selectedIds.length} {selectedIds.length === 1 ? 'question' : 'questions'} selected
      </p>
    </div>
  )
}
