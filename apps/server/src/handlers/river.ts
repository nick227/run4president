import { RiverService } from '../services/RiverService'

const riverService = new RiverService()

export async function getRiver(request: any, reply: any) {
  const result = await riverService.getPage(request.query)
  return reply.send(result)
}
