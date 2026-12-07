import { describe, it, expect } from 'vitest'
import { dayRecord, weekSummary, weekDates, localParts, type Punch } from '@/lib/attendance'

// Mexico City is UTC-6 all year (no daylight saving since 2022)
const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00-06:00`).toISOString()
const tarde = { '2': { in: '16:00', out: '20:30' }, '3': { in: '16:00', out: '20:30' } } // mar, mié
const opts = { today: '2026-12-10', now: at('2026-12-10', '18:00'), toleranceMin: 10 }

describe('checador', () => {
  it('reads local time in Mexico City', () => {
    expect(localParts(at('2026-12-08', '16:05'))).toEqual({ date: '2026-12-08', time: '16:05' })
  })

  it('counts hours minus the break and flags a late arrival past tolerance', () => {
    const p: Punch[] = [
      { employee_id: 'a', kind: 'entrada', punched_at: at('2026-12-08', '16:15') },
      { employee_id: 'a', kind: 'descanso', punched_at: at('2026-12-08', '18:00') },
      { employee_id: 'a', kind: 'regreso', punched_at: at('2026-12-08', '18:30') },
      { employee_id: 'a', kind: 'salida', punched_at: at('2026-12-08', '20:30') },
    ]
    const d = dayRecord('2026-12-08', p, tarde, opts)
    expect(d.entrada).toBe('16:15')
    expect(d.salida).toBe('20:30')
    expect(d.breakMin).toBe(30)
    expect(d.workedMin).toBe(3 * 60 + 45)
    expect(d.status).toBe('retardo')
    expect(d.lateMin).toBe(15)
  })

  it('within tolerance is on time', () => {
    const p: Punch[] = [
      { employee_id: 'a', kind: 'entrada', punched_at: at('2026-12-08', '16:08') },
      { employee_id: 'a', kind: 'salida', punched_at: at('2026-12-08', '20:30') },
    ]
    expect(dayRecord('2026-12-08', p, tarde, opts).status).toBe('ok')
  })

  it('a scheduled past day with no entrada is a falta; an unscheduled one is descanso', () => {
    expect(dayRecord('2026-12-09', [], tarde, opts).status).toBe('falta')
    expect(dayRecord('2026-12-07', [], tarde, opts).status).toBe('descanso')
  })

  it('today with an open shift counts up to now', () => {
    const p: Punch[] = [{ employee_id: 'a', kind: 'entrada', punched_at: at('2026-12-10', '16:00') }]
    const d = dayRecord('2026-12-10', p, { '4': { in: '16:00', out: '20:30' } }, opts)
    expect(d.status).toBe('en_turno')
    expect(d.workedMin).toBe(120)
  })

  it('a past day without salida is flagged', () => {
    const p: Punch[] = [{ employee_id: 'a', kind: 'entrada', punched_at: at('2026-12-08', '16:00') }]
    expect(dayRecord('2026-12-08', p, tarde, opts).status).toBe('sin_salida')
  })

  it('summarises the week from Monday', () => {
    const dates = weekDates('2026-12-10')
    expect(dates[0]).toBe('2026-12-07')
    expect(dates[6]).toBe('2026-12-13')
    const p: Punch[] = [
      { employee_id: 'a', kind: 'entrada', punched_at: at('2026-12-08', '16:20') },
      { employee_id: 'a', kind: 'salida', punched_at: at('2026-12-08', '20:30') },
      { employee_id: 'b', kind: 'entrada', punched_at: at('2026-12-09', '16:00') },
    ]
    const s = weekSummary({ id: 'a', name: 'Ana', schedule: tarde }, dates, p, opts)
    expect(s.workedMin).toBe(250)
    expect(s.retardos).toBe(1)
    expect(s.faltas).toBe(1)
    expect(s.scheduledMin).toBe(540)
  })
})
