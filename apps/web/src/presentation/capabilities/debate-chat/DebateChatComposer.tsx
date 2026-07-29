import { useState } from 'react'
import { Button } from '@/presentation/ui/forms/Button'

type DebateChatComposerProps = {
  onSend: (text: string) => Promise<unknown>
  isSending?: boolean
}

export function DebateChatComposer({ onSend, isSending }: DebateChatComposerProps) {
  const [text, setText] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim() || isSending) return
    try {
      await onSend(text)
      setText('')
    } catch {
      // Error handled by caller/mutation
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-2">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Compose your statement or rebuttal..."
        className="w-full min-h-[80px] p-3 text-sm rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary resize-y"
        disabled={isSending}
      />
      <div className="flex justify-end">
        <Button type="submit" disabled={!text.trim() || isSending}>
          {isSending ? 'Sending...' : 'Send Statement'}
        </Button>
      </div>
    </form>
  )
}
