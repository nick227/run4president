import 'dotenv/config'
import { RiverWorker } from '../apps/server/src/workers/RiverWorker'

async function main() {
  const worker = new RiverWorker()
  const command = process.argv[2] ?? 'drain'
  const entityIds = process.argv.slice(3)

  if (command === 'rebuild-posts') {
    console.log(await worker.rebuildPosts(entityIds.length ? entityIds : undefined))
  } else if (command === 'replay-failures') {
    await worker.replayFailures({
      entityType: 'Post',
      entityIds: entityIds.length ? entityIds : undefined,
    })
    console.log(await worker.drain())
  } else if (command === 'watch') {
    worker.startPolling()
    console.log('River worker polling')
  } else {
    console.log(await worker.drain())
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
