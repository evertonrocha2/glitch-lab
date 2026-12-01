import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { I18nProvider } from '../../../lib/i18n/I18nProvider.jsx'
import { answer, FOES, HIT_XP, KILL_XP, LEVEL_XP, newBattle, QUESTIONS } from './battle.js'
import BattleCard from './battle-card.jsx'

const bank = QUESTIONS.en
const renderWithProviders = (ui) => render(<I18nProvider locale="en">{ui}</I18nProvider>)

describe('battle rules', () => {
  it('a right answer hits the monster and pays XP', () => {
    const start = newBattle()
    const { state, outcome, gained } = answer(start, bank[0].answer, bank)
    expect(outcome).toBe('hit')
    expect(gained).toBe(HIT_XP)
    expect(state.foeHp).toBe(start.foeHp - 1)
    expect(state.xp).toBe(start.xp + HIT_XP)
    expect(state.q).toBe(1)
  })

  it('a wrong answer pays nothing, breaks the streak and keeps the monster', () => {
    const hit = answer(newBattle(), bank[0].answer, bank).state
    const { state, outcome } = answer(hit, (bank[1].answer + 1) % 3, bank)
    expect(outcome).toBe('miss')
    expect(state.foeHp).toBe(hit.foeHp)
    expect(state.xp).toBe(hit.xp)
    expect(state.streak).toBe(0)
  })

  it('the last hit beats the monster, pays the bonus and brings the next one at full hp', () => {
    let state = newBattle()
    let last = null
    for (let i = 0; i < FOES[0].hp; i++) {
      last = answer(state, bank[state.q].answer, bank)
      state = last.state
    }
    expect(last.outcome).toBe('kill')
    expect(last.gained).toBe(HIT_XP + KILL_XP)
    expect(state.foe).toBe(1)
    expect(state.foeHp).toBe(FOES[1].hp)
  })

  it('levels up past the bar and keeps the rest', () => {
    const { state, levelUp } = answer({ ...newBattle(), xp: LEVEL_XP - 10 }, bank[0].answer, bank)
    expect(levelUp).toBe(true)
    expect(state.level).toBe(newBattle().level + 1)
    expect(state.xp).toBe(HIT_XP - 10)
  })

  it('every question has three options and an answer among them', () => {
    for (const list of Object.values(QUESTIONS)) {
      for (const q of list) {
        expect(q.options).toHaveLength(3)
        expect(q.options[q.answer]).toBeDefined()
      }
    }
  })
})

describe('BattleCard', () => {
  it('asks a question and answers a click in words', async () => {
    renderWithProviders(<BattleCard />)
    expect(screen.getByText(bank[0].q)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: bank[0].options[bank[0].answer] }))
    expect(screen.getByText(/Math, right\. 30 XP and a hit on the Slime\./)).toBeInTheDocument()
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled()
  })

  it('says what the answer was after a miss', async () => {
    renderWithProviders(<BattleCard />)
    await userEvent.click(screen.getByRole('button', { name: bank[0].options[(bank[0].answer + 1) % 3] }))
    expect(screen.getByText(`Not this time: it was ${bank[0].options[bank[0].answer]}. The Slime hit back.`)).toBeInTheDocument()
  })
})
