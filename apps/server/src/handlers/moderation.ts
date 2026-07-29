import { NotificationService } from '../services/NotificationService'
import { ReportService, ModerationService } from '../services/ModerationService'

const notificationService = new NotificationService()
const reportService = new ReportService()
const moderationService = new ModerationService()

export async function listNotifications(request: any, reply: any) {
  const result = await notificationService.list(request.user.id, request.query)
  return reply.send(result)
}

export async function markNotificationsRead(request: any, reply: any) {
  const result = await notificationService.markRead(request.user.id, request.body ?? {})
  return reply.send(result)
}

export async function getUnreadNotificationCount(request: any, reply: any) {
  const result = await notificationService.getUnreadCount(request.user.id)
  return reply.send(result)
}

export async function createReport(request: any, reply: any) {
  const report = await reportService.create(request.user.id, request.body)
  return reply.status(201).send({ data: report })
}

export async function listModerationCases(request: any, reply: any) {
  const result = await moderationService.listCases(request.query)
  return reply.send(result)
}

export async function getModerationCase(request: any, reply: any) {
  const moderationCase = await moderationService.getCase(request.params.caseId)
  return reply.send({ data: moderationCase })
}

export async function createModerationAction(request: any, reply: any) {
  const moderationCase = await moderationService.createAction(request.params.caseId, request.user.id, request.body)
  return reply.status(201).send({ data: moderationCase })
}
