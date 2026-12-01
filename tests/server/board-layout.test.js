// @vitest-environment node
import { beforeEach, expect, it } from 'vitest'
import { DEFAULT_LAYOUT } from '../../shared/board-layout.js'
import { api, useTempStore } from './helpers.js'

beforeEach(async () => {
  await useTempStore()
})

const get = async (token) => (await (await api('/api/board/layout', { method: 'GET', token })).json()).layout
const put = (layout, token) => api('/api/board/layout', { method: 'PUT', body: { layout }, token })

it('asks for sign in', async () => {
  expect((await api('/api/board/layout', { method: 'GET', token: null })).status).toBe(401)
  expect((await put(DEFAULT_LAYOUT, null)).status).toBe(401)
})

it('starts with the default board and keeps what I save, cleaned, for me only', async () => {
  expect(await get()).toEqual(DEFAULT_LAYOUT)
  const res = await put({
    columns: [{ id: 'c-review01', name: '  Pra   revisar ' }, { id: 'new', name: 'Entrada' }, { id: 'training' }],
    pins: { 'case-1': 'c-review01', 'case-2': 'new' },
  })
  expect(res.status).toBe(200)
  const saved = {
    columns: [
      { id: 'c-review01', name: 'Pra revisar' },
      { id: 'new', name: 'Entrada' },
      { id: 'training', name: null },
      { id: 'solved', name: null },
    ],
    pins: { 'case-1': 'c-review01' },
  }
  expect((await res.json()).layout).toEqual(saved)
  expect(await get()).toEqual(saved)
  expect(await get('dev:bob')).toEqual(DEFAULT_LAYOUT)
})

it('refuses a body that is not a layout, or one with too many columns', async () => {
  for (const body of [{}, { layout: 'x' }, { layout: { columns: 'x' } }]) {
    expect((await api('/api/board/layout', { method: 'PUT', body })).status).toBe(400)
  }
  const many = Array.from({ length: 13 }, (_, i) => ({ id: `c-col${String(i).padStart(4, '0')}`, name: `C${i}` }))
  expect((await put({ columns: many })).status).toBe(400)
})
