import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// Each test gets a fresh module (its state is one page load) and a splash in the page.
async function load() {
  vi.resetModules()
  return import('./splash.js')
}

beforeEach(() => {
  vi.useFakeTimers()
  document.body.innerHTML = '<div id="splash" class="sq-load sq-load--page"></div>'
})

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const splash = () => document.getElementById('splash')

it('fades the splash out and removes it once the app is up', async () => {
  const { appReady, splashShowing } = await load()
  expect(splashShowing()).toBe(true)
  appReady()
  await vi.advanceTimersByTimeAsync(600)
  expect(splash()).toHaveClass('sq-load--out')
  await vi.advanceTimersByTimeAsync(300)
  expect(splash()).toBeNull()
  expect(splashShowing()).toBe(false)
})

it('keeps the splash while a page still waits for its code', async () => {
  const { appReady, holdSplash } = await load()
  const release = holdSplash()
  appReady()
  await vi.advanceTimersByTimeAsync(5000)
  expect(splash()).not.toHaveClass('sq-load--out')
  release()
  release()
  await vi.advanceTimersByTimeAsync(2500)
  expect(splash()).toBeNull()
})

it('survives an effect that runs, is undone and runs again in one go (strict mode)', async () => {
  const { appReady, holdSplash } = await load()
  const first = holdSplash()
  appReady()
  first()
  const second = holdSplash()
  await vi.advanceTimersByTimeAsync(5000)
  expect(splash()).not.toBeNull()
  expect(splash()).not.toHaveClass('sq-load--out')
  second()
  await vi.advanceTimersByTimeAsync(2500)
  expect(splash()).toBeNull()
})

it('does nothing on a page without a splash', async () => {
  document.body.innerHTML = ''
  const { appReady, holdSplash, splashShowing } = await load()
  expect(splashShowing()).toBe(false)
  holdSplash()()
  appReady()
  await vi.advanceTimersByTimeAsync(3000)
})
