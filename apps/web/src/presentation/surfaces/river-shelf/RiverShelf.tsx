import { useRef, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/presentation/ui/forms/Button'

type Props = {
  title: string
  description?: string
  href?: string
  children: ReactNode
}

export function RiverShelf({ title, description, href, children }: Props) {
  const scrollerRef = useRef<HTMLUListElement>(null)

  function scroll(direction: -1 | 1) {
    scrollerRef.current?.scrollBy({
      left: direction * Math.max(240, scrollerRef.current.clientWidth * 0.82),
      behavior: 'smooth',
    })
  }

  return (
    <section aria-labelledby={`river-shelf-${title.replace(/\s+/g, '-').toLowerCase()}`}>
      <header className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={`river-shelf-${title.replace(/\s+/g, '-').toLowerCase()}`}
            className="text-base font-semibold"
          >
            {title}
          </h2>
          {description ? (
            <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden h-9 min-h-9 w-9 sm:inline-flex"
            aria-label={`Scroll ${title} left`}
            onClick={() => scroll(-1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden h-9 min-h-9 w-9 sm:inline-flex"
            aria-label={`Scroll ${title} right`}
            onClick={() => scroll(1)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
          {href ? (
            <Link
              to={href}
              className="inline-flex min-h-9 items-center rounded-md px-2 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              See all
            </Link>
          ) : null}
        </div>
      </header>

      <ul
        ref={scrollerRef}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0"
      >
        {children}
      </ul>
    </section>
  )
}
