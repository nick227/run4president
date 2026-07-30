import type { LucideIcon } from 'lucide-react'
import { cn } from '@/presentation/ui/cn'

type DirectoryThumbnailProps = {
  src?: string | null
  videoSrc?: string | null
  alt?: string
  fallbackIcon?: LucideIcon
  className?: string
}

/**
 * Locked 4:3 directory media — image, muted video preview, or icon fallback.
 * Domain-agnostic; callers resolve media URLs before passing src/videoSrc.
 */
export function DirectoryThumbnail({
  src,
  videoSrc,
  alt = '',
  fallbackIcon: FallbackIcon,
  className,
}: DirectoryThumbnailProps) {
  return (
    <div className={cn('directory-thumb flex items-center justify-center', className)}>
      {src ? (
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      ) : videoSrc ? (
        <video
          src={videoSrc}
          aria-label={alt || 'Video preview'}
          className="h-full w-full object-cover"
          muted
          playsInline
          preload="metadata"
        />
      ) : FallbackIcon ? (
        <FallbackIcon size={22} className="text-muted-foreground" aria-hidden="true" />
      ) : null}
    </div>
  )
}
