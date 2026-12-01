import { Router } from 'express'
import { requireAuth } from '../../core/middlewares/auth.js'
import { badRequest } from '../../core/errors.js'
import { DEFAULT_LAYOUT, MAX_COLUMNS, normalizeLayout } from '../../../shared/board-layout.js'

// The board's layout (shared/board-layout.js): one document per account. GET answers the default
// layout until the student changes something; PUT replaces it, cleaned the same way the browser does.
export async function getLayout(req, res) {
  const saved = await req.deps.store.getBoardLayout(req.user.id)
  res.json({ layout: normalizeLayout(saved ?? DEFAULT_LAYOUT) })
}

export async function putLayout(req, res) {
  const body = req.body?.layout
  if (!body || typeof body !== 'object' || !Array.isArray(body.columns)) throw badRequest('Send the board layout.')
  if (body.columns.length > MAX_COLUMNS) throw badRequest(`A board holds up to ${MAX_COLUMNS} columns.`)
  const layout = normalizeLayout(body)
  await req.deps.store.saveBoardLayout(req.user.id, layout)
  res.json({ layout })
}

export const boardRoutes = Router().get('/board/layout', requireAuth, getLayout).put('/board/layout', requireAuth, putLayout)
