import { CampaignService } from '../services/CampaignService'

const campaignService = new CampaignService()

export async function listCampaigns(request: any, reply: any) {
  const result = await campaignService.list(request.query)
  return reply.send(result)
}

export async function createCampaign(request: any, reply: any) {
  const campaign = await campaignService.create(request.user.id, request.body)
  return reply.status(201).send({ data: campaign })
}

export async function getCampaign(request: any, reply: any) {
  const campaign = await campaignService.get(request.params.campaignId)
  return reply.send({ data: campaign })
}

export async function getCampaignByHandle(request: any, reply: any) {
  const campaign = await campaignService.getByHandle(request.params.handle)
  return reply.send({ data: campaign })
}

export async function updateCampaign(request: any, reply: any) {
  const campaign = await campaignService.update(request.params.campaignId, request.user.id, request.body)
  return reply.send({ data: campaign })
}

export async function launchCampaign(request: any, reply: any) {
  const campaign = await campaignService.launch(request.params.campaignId, request.user.id)
  return reply.send({ data: campaign })
}

export async function suspendCampaign(request: any, reply: any) {
  const campaign = await campaignService.suspend(request.params.campaignId, request.user.id)
  return reply.send({ data: campaign })
}

export async function resumeCampaign(request: any, reply: any) {
  const campaign = await campaignService.resume(request.params.campaignId, request.user.id)
  return reply.send({ data: campaign })
}

export async function withdrawCampaign(request: any, reply: any) {
  const campaign = await campaignService.withdraw(request.params.campaignId, request.user.id)
  return reply.send({ data: campaign })
}

export async function getCampaignTransparencyRecord(request: any, reply: any) {
  const record = await campaignService.getTransparencyRecord(request.params.campaignId)
  return reply.send({ data: record })
}

export async function listCampaignPosts(request: any, reply: any) {
  const result = await campaignService.listPosts(request.params.campaignId, request.query)
  return reply.send(result)
}

export async function listCampaignPollResponses(request: any, reply: any) {
  const result = await campaignService.listPollResponses(request.params.campaignId, request.query)
  return reply.send(result)
}
