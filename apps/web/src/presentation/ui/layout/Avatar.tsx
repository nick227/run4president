import { useEffect, useState } from 'react'
import { cn } from '@/presentation/ui/cn'

interface AvatarProps {
  src?: string | null
  name?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizes = {
  sm: 'h-7 w-7 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-12 w-12 text-base',
}

export function Avatar({ src, name, size = 'md', className }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showImage = Boolean(src && failedSrc !== src)

  useEffect(() => {
    setFailedSrc(null)
  }, [src])

  const initials = name
    ?.split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() ?? '?'

  return (
    <div
      className={cn(
        'rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0 font-medium',
        sizes[size],
        className
      )}
    >
      {showImage
        ? (
            <img
              src={src!}
              alt={name ?? ''}
              className="h-full w-full object-cover"
              loading="lazy"
              decoding="async"
              onError={() => setFailedSrc(src ?? null)}
            />
          )
        : <span className="text-muted-foreground">{initials}</span>
      }
    </div>
  )
}
