/**
 * Arcilla 06 — checador del personal: cálculo de horas, descansos, retardos y faltas.
 * Funciones puras (sin Supabase) para poder probarlas.
 */

export type PunchKind = 'entrada' | 'descanso' | 'regreso' | 'salida'

export const PUNCH_LABELS: Record<PunchKind, string> = {
  entrada: 'Entrada',
  descanso: 'Salir a descanso',
  regreso: 'Regreso de descanso',
  salida: 'Salida',
}

export const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

export const DEFAULT_TZ = 'America/Mexico_City'

/** Horario por día de la semana (0 = domingo). Días sin entrada = descanso. */
export type Schedule = Record<string, { in: string; out: string } | undefined>

export interface Punch { employee_id: string; kind: PunchKind; punched_at: string }
export interface StaffMember { id: string; name: string; schedule: Schedule | null }

export interface DayRecord {
  date: string
  scheduled: { in: string; out: string } | null
  entrada: string | null
  salida: string | null
  breakMin: number
  workedMin: number
  lateMin: number
  status: 'ok' | 'retardo' | 'falta' | 'sin_salida' | 'en_turno' | 'pendiente' | 'descanso' | 'extra'
}

/** yyyy-mm-dd and HH:mm of an instant in a time zone. */
export function localParts(iso: string, tz = DEFAULT_TZ): { date: string; time: string } {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  })
  const p = Object.fromEntries(f.formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  const hour = p.hour === '24' ? '00' : p.hour
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${hour}:${p.minute}` }
}

export const toMin = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + (m || 0) }

export function fmtHours(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return `${h}:${String(m).padStart(2, '0')}`
}

export function weekdayOf(dateIso: string): number {
  return new Date(dateIso + 'T12:00:00Z').getUTCDay()
}

/** Monday..Sunday of the week that contains the date. */
export function weekDates(dateIso: string): string[] {
  const d = new Date(dateIso + 'T12:00:00Z')
  const back = (d.getUTCDay() + 6) % 7
  d.setUTCDate(d.getUTCDate() - back)
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(d)
    x.setUTCDate(d.getUTCDate() + i)
    return x.toISOString().slice(0, 10)
  })
}

/** One employee, one day. `now` closes an open shift for today's running total. */
export function dayRecord(
  date: string, punches: Punch[], schedule: Schedule | null, opts: { today: string; now: string; tz?: string; toleranceMin: number },
): DayRecord {
  const tz = opts.tz ?? DEFAULT_TZ
  const scheduled = schedule?.[String(weekdayOf(date))] ?? null
  const list = punches
    .filter((p) => localParts(p.punched_at, tz).date === date)
    .sort((a, b) => a.punched_at.localeCompare(b.punched_at))
  const first = list.find((p) => p.kind === 'entrada') ?? null
  const lastOut = [...list].reverse().find((p) => p.kind === 'salida') ?? null

  let breakMin = 0
  let workedMs = 0
  let openAt: number | null = null
  let breakAt: number | null = null
  for (const p of list) {
    const t = Date.parse(p.punched_at)
    if (p.kind === 'entrada') openAt = t
    else if (p.kind === 'descanso' && openAt !== null) { workedMs += t - openAt; openAt = null; breakAt = t }
    else if (p.kind === 'regreso') { if (breakAt !== null) breakMin += (t - breakAt) / 60000; breakAt = null; openAt = t }
    else if (p.kind === 'salida' && openAt !== null) { workedMs += t - openAt; openAt = null }
  }
  const stillIn = openAt !== null
  if (stillIn && date === opts.today) workedMs += Date.parse(opts.now) - openAt!

  const entrada = first ? localParts(first.punched_at, tz).time : null
  const salida = lastOut && !stillIn ? localParts(lastOut.punched_at, tz).time : null
  const lateMin = scheduled && entrada ? Math.max(0, toMin(entrada) - toMin(scheduled.in)) : 0

  let status: DayRecord['status']
  if (!first) status = !scheduled ? 'descanso' : date < opts.today ? 'falta' : 'pendiente'
  else if (stillIn) status = date === opts.today ? 'en_turno' : 'sin_salida'
  else if (!scheduled) status = 'extra'
  else if (lateMin > opts.toleranceMin) status = 'retardo'
  else status = 'ok'

  return {
    date, scheduled, entrada, salida,
    breakMin: Math.round(breakMin),
    workedMin: Math.max(0, Math.round(workedMs / 60000)),
    lateMin: status === 'retardo' ? lateMin : 0,
    status,
  }
}

export interface WeekSummary {
  employee: StaffMember
  days: DayRecord[]
  workedMin: number
  scheduledMin: number
  retardos: number
  faltas: number
  sinSalida: number
}

export function weekSummary(
  employee: StaffMember, dates: string[], punches: Punch[], opts: { today: string; now: string; tz?: string; toleranceMin: number },
): WeekSummary {
  const mine = punches.filter((p) => p.employee_id === employee.id)
  const days = dates.map((d) => dayRecord(d, mine, employee.schedule, opts))
  return {
    employee,
    days,
    workedMin: days.reduce((a, d) => a + d.workedMin, 0),
    scheduledMin: days.reduce((a, d) => a + (d.scheduled ? Math.max(0, toMin(d.scheduled.out) - toMin(d.scheduled.in)) : 0), 0),
    retardos: days.filter((d) => d.status === 'retardo').length,
    faltas: days.filter((d) => d.status === 'falta').length,
    sinSalida: days.filter((d) => d.status === 'sin_salida').length,
  }
}

export const STATUS_LABELS: Record<DayRecord['status'], string> = {
  ok: 'A tiempo',
  retardo: 'Retardo',
  falta: 'Falta',
  sin_salida: 'Sin salida',
  en_turno: 'En turno',
  pendiente: 'Por llegar',
  descanso: 'Descanso',
  extra: 'Día extra',
}
