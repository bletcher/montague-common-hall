import { describe, expect, it } from 'vitest'

import { rentalProgress, sameValue, stepChanged, type StepValues } from '@/lib/rentalSteps'

const TODAY = '2027-03-01'
const at = (v: Partial<StepValues>) =>
  rentalProgress({ status: 'new', day: '2027-04-10', ...v }, TODAY)
const states = (v: Partial<StepValues>) => at(v).steps.map((s) => s.state)
const now = (v: Partial<StepValues>) => at(v).steps.find((s) => s.state === 'now')

describe('rental steps', () => {
  it('starts a new request at step 1, the scheduler’s turn', () => {
    expect(at({}).current).toBe('reply')
    expect(states({})).toEqual(['now', 'later', 'later', 'later', 'later', 'later', 'later'])
    expect(now({})?.turn).toBe('you')
  })

  it('waits for the renter once replied', () => {
    expect(now({ status: 'replied' })).toMatchObject({ key: 'yes', turn: 'renter' })
  })

  it('asks for the calendar entry once held, then waits on the paperwork', () => {
    expect(now({ status: 'held' })).toMatchObject({ key: 'calendar', turn: 'you' })
    const p = at({ status: 'held', onCalendar: true, rentReceived: '2027-03-01' })
    expect(p.current).toBe('paperwork')
    expect(p.steps[3]).toMatchObject({ turn: 'renter', summary: '1 of 3 in' })
  })

  it('still asks for the calendar entry if the paperwork came first', () => {
    expect(at({ status: 'confirmed' }).current).toBe('calendar')
  })

  it('holds the lock box step until a week before the event', () => {
    const early = now({ status: 'confirmed', onCalendar: true })
    expect(early).toMatchObject({ key: 'lockbox', turn: 'wait' })
    expect(early?.summary).toContain('Apr 3')
    const due = rentalProgress(
      { status: 'confirmed', day: '2027-03-05', onCalendar: true },
      TODAY,
    ).steps.find((s) => s.state === 'now')
    expect(due).toMatchObject({ key: 'lockbox', turn: 'you' })
  })

  it('waits for the event, then asks for the hall check', () => {
    const base = { onCalendar: true, lockBoxCodeSent: '2027-03-01T12:00:00.000Z' }
    const before = now({ ...base, status: 'confirmed' })
    expect(before).toMatchObject({ key: 'check', turn: 'wait' })
    expect(before?.summary).toContain('Apr 11')
    const due = at({ ...base, status: 'after', day: '2027-02-27' })
    expect(due.current).toBe('check')
    expect(due.steps[5]).toMatchObject({ turn: 'you' })
    const checked = at({
      ...base,
      status: 'after',
      day: '2027-02-27',
      hallCheck: { condition: 'good', approved: true },
    })
    expect(checked.steps[5]).toMatchObject({
      state: 'done',
      summary: 'Good, OK to return the deposit',
    })
    expect(checked.current).toBe('after')
  })

  it('then asks for the key, checklist and deposit', () => {
    const base = {
      onCalendar: true,
      lockBoxCodeSent: '2027-03-01T12:00:00.000Z',
      hallCheck: { condition: 'fair' as const },
    }
    expect(now({ ...base, status: 'confirmed' })).toMatchObject({ key: 'after', turn: 'wait' })
    expect(now({ ...base, status: 'after', keyReturned: true })).toMatchObject({
      key: 'after',
      turn: 'you',
      summary: '1 of 3 done',
    })
    expect(at({ ...base, status: 'confirmed', day: '2027-02-20' }).current).toBe('after')
  })

  it('marks every step done when closed, and nothing current when declined', () => {
    const closed = at({ status: 'closed', onCalendar: true, lockBoxCodeSent: '2027-03-01' })
    expect(closed).toMatchObject({ current: null, finished: 'closed' })
    expect(closed.steps.every((s) => s.state === 'done')).toBe(true)
    const declined = at({ status: 'declined' })
    expect(declined).toMatchObject({ current: null, finished: 'declined' })
    expect(declined.steps[0].summary).toBe('Declined or withdrawn')
    expect(
      states({ status: 'declined' })
        .slice(1)
        .every((s) => s === 'later'),
    ).toBe(true)
  })
})

describe('which step has unsaved changes', () => {
  const sent = { at: '2027-03-01T12:00:00.000Z', by: 1, name: 'Ann' }
  const changed = (saved: object, now: object) =>
    (['reply', 'yes', 'calendar', 'paperwork', 'lockbox', 'check', 'after'] as const).filter((s) =>
      stepChanged(s, saved, now),
    )

  it('finds only the step whose handler changed', () => {
    expect(
      changed({ stepHandlers: { reply: 1 } }, { stepHandlers: { reply: 1, paperwork: 2 } }),
    ).toEqual(['paperwork'])
    expect(changed({ stepHandlers: { check: 1 } }, { stepHandlers: {} })).toEqual(['check'])
  })

  it('finds the step an email, the way in or the hall check belongs to', () => {
    const was = { workflow: { sent: { available: sent } } }
    const now = (w: object) => ({
      workflow: { access: 'lockbox', sent: { available: sent }, ...w },
    })
    expect(changed(was, now({}))).toEqual([])
    expect(changed({}, now({}))).toEqual(['reply'])
    expect(changed(was, now({ sent: { available: sent, paperwork: sent } }))).toEqual(['paperwork'])
    expect(changed(was, now({ sent: { available: sent, before: sent } }))).toEqual(['lockbox'])
    expect(changed(was, now({ sent: { available: sent, thanks: sent } }))).toEqual(['after'])
    expect(changed(was, now({ access: 'key' }))).toEqual(['lockbox'])
    expect(changed(was, now({ hallCheck: { condition: 'good' } }))).toEqual(['check'])
  })

  it('counts every kind of empty as the same', () => {
    expect(sameValue(undefined, null)).toBe(true)
    expect(sameValue('', null)).toBe(true)
    expect(sameValue(false, undefined)).toBe(true)
    expect(sameValue(0, null)).toBe(false)
    expect(sameValue(['stage'], ['stage'])).toBe(true)
    expect(sameValue(['stage'], ['stage', 'kitchen'])).toBe(false)
  })
})
