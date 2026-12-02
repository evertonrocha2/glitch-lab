import { Router } from 'express'
import { requireAuth } from '../../core/middlewares/auth.js'
import * as controller from './cases.controller.js'

export const casesRoutes = Router()
  .get('/cases', requireAuth, controller.list)
  .post('/cases/analyze', requireAuth, controller.analyze)
  .post('/cases/from-question', requireAuth, controller.fromQuestion)
  .post('/cases/chat', requireAuth, controller.chat)
  .post('/cases/from-chat', requireAuth, controller.fromChat)
