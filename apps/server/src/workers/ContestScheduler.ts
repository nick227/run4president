import { db } from '@project/db'
import { ContestService } from '../services/ContestService'

const ACTIVE_STATUSES = [
  'NOMINATIONS_SCHEDULED',
  'NOMINATIONS_OPEN',
  'QUALIFICATION',
  'VOTING_SCHEDULED',
  'OPEN',
  'UNDER_REVIEW',
] as const

export type BatchResult = {
  /** Rows returned from the findMany query. */
  selected: number
  /** Rows whose advisory lock was acquired (i.e. not skipped due to a peer replica). */
  claimed: number
  /** Rows where syncLifecycle completed without error, but no status changed. */
  unchanged: number
  /** Rows where syncLifecycle resulted in a status transition. */
  advanced: number
  /** Rows skipped because another replica already held the advisory lock. */
  skippedLocked: number
  /** Rows that errored for reasons other than a lock conflict. */
  failed: number
  /** Total CAS retry iterations across all rows (useful for replica-contention metrics). */
  casRetries: number
}

/**
 * Advances contest phases from server time, including idempotent result
 * finalization. Request-time lifecycle checks remain as a second line of
 * defense so correctness never depends on the poll interval.
 *
 * Cross-replica safety: each row's syncLifecycle call uses lockMode: 'try',
 * which attempts pg_try_advisory_xact_lock(hashtext('contest-lifecycle:<id>'))
 * inside the CAS transaction. If a second replica already holds that lock,
 * the row is skipped (skippedLocked += 1) rather than double-processed.
 * One contest's failure or lock-miss does not abort the rest of the batch
 * (try/catch per row, matching RiverWorker's processDelivery pattern).
 */
export class ContestScheduler {
  private running = false
  private stopPolling: (() => void) | null = null
  private readonly contests: Pick<ContestService, 'syncLifecycle'>

  constructor(contests: Pick<ContestService, 'syncLifecycle'> = new ContestService()) {
    this.contests = contests
  }

  async runBatch(): Promise<BatchResult> {
    const rows = await db.contest.findMany({
      where: { status: { in: [...ACTIVE_STATUSES] } },
      select: { id: true },
      orderBy: { updatedAt: 'asc' },
      take: 100,
    })

    let claimed = 0
    let unchanged = 0
    let advanced = 0
    let skippedLocked = 0
    let failed = 0
    let casRetries = 0

    for (const row of rows) {
      try {
        // lockMode: 'try' uses pg_try_advisory_xact_lock — returns immediately
        // if the lock is held rather than waiting. A peer replica processing
        // this contest will hold the same lock key for the duration of its CAS
        // transaction; we skip cleanly rather than queue up or retry.
        const result = await this.contests.syncLifecycle(row.id, { lockMode: 'try' })
        casRetries += result.casRetries
        if (!result.claimed) {
          skippedLocked += 1
          continue
        }
        claimed += 1
        if (result.transitioned) advanced += 1
        else unchanged += 1
      } catch (error: any) {
        failed += 1
        console.error('[contest-scheduler] row error', { contestId: row.id, error })
      }
    }

    return { selected: rows.length, claimed, unchanged, advanced, skippedLocked, failed, casRetries }
  }

  startPolling(intervalMs = Number(process.env.CONTEST_SCHEDULER_POLL_MS ?? 15_000)) {
    if (this.stopPolling) return this.stopPolling
    const tick = async () => {
      if (this.running) return
      this.running = true
      try {
        const result = await this.runBatch()
        if (result.advanced > 0 || result.failed > 0 || result.skippedLocked > 0) {
          console.info('[contest-scheduler]', result)
        }
      } catch (error) {
        console.error('[contest-scheduler]', error)
      } finally {
        this.running = false
      }
    }
    void tick()
    const timer = setInterval(() => void tick(), intervalMs)
    timer.unref()
    this.stopPolling = () => {
      clearInterval(timer)
      this.stopPolling = null
    }
    return this.stopPolling
  }

  async stop() {
    this.stopPolling?.()
    this.stopPolling = null
    const deadline = Date.now() + 5_000
    while (this.running && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
  }
}
