import { Share, Link as LinkIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button, type ButtonProps } from '@/presentation/ui/forms/Button'

type Props = {
  title: string
  text?: string
  url: string
  label?: string
} & Pick<ButtonProps, 'size' | 'variant' | 'className'>

/**
 * Triggers the native share sheet on mobile/supporting browsers
 * (navigator.share); falls back to copying the URL to the clipboard
 * everywhere else. One implementation so every "share this" entry point
 * (debate setup, live debate, later: posts/campaigns) behaves identically.
 */
export function ShareButton({ title, text, url, label = 'Invite', size = 'sm', variant = 'outline', className }: Props) {
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  async function handleShare() {
    if (canNativeShare) {
      try {
        await navigator.share({ title, text, url })
      } catch (err) {
        // AbortError is just the user canceling the share sheet — not a failure.
        if ((err as Error)?.name !== 'AbortError') {
          toast.error('Could not open share sheet')
        }
      }
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link copied to clipboard')
    } catch {
      toast.error('Could not copy link')
    }
  }

  return (
    <Button type="button" size={size} variant={variant} className={className} onClick={handleShare}>
      {canNativeShare ? <Share className="h-4 w-4" aria-hidden="true" /> : <LinkIcon className="h-4 w-4" aria-hidden="true" />}
      {label}
    </Button>
  )
}
