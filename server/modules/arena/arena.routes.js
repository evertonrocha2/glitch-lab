import { Router } from 'express'
import { requireAuth } from '../../core/middlewares/auth.js'
import * as arena from './arena.service.js'

// The endless arena: today's tally, the next question and grading an answer.
export const arenaRoutes = Router()
  .get('/arena', requireAuth, async (req, res) => {
    res.json(await arena.arenaToday(req.deps.store, req.user, req.query.day))
  })
  .post('/arena/next', requireAuth, async (req, res) => {
    res.json(await arena.nextQuestion(req.deps.store, req.user, req.body, req.locale))
  })
  .post('/arena/answer', requireAuth, async (req, res) => {
    res.json(await arena.answerQuestion(req.deps.store, req.user, req.body, req.locale))
  })
