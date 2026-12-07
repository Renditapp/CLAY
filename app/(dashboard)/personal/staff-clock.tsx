'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Delete, Lock, ChevronLeft, ChevronRight, Camera, Download, Plus } from 'lucide-react'
import { QuickPhotoButton } from '@/components/arcilla/photo-capture'
import { uploadLooseImage, signedUrls } from '@/lib/photos'
import {
  PUNCH_LABELS, WEEKDAYS, STATUS_LABELS, localParts, weekDates, weekSummary, fmtHours, weekdayOf,
  type PunchKind, type Schedule, type Punch,
} from '@/lib/attendance'

interface Employee { id: string; name: string; schedule: Schedule; is_active: boolean }
interface PunchRow extends Punch { id: string; photo_path: string | null }
interface Lookup { employee_id: string; name: string; last_kind: string | null; last_at: string | null; next_kinds: string[] }

const addDaysIso = (iso: string, n: number) => {
  const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10)
}

export function StaffClock({ businessId, businessName, tz, isOwner, hasOwnerPin, toleranceMin: initialTol, employees: initialEmployees }: {
  businessId: string; businessName: string; tz: string; isOwner: boolean; hasOwnerPin: boolean; toleranceMin: number; employees: Employee[]
}) {
  const supabase = createClient()

  // ─── Checar ──────────────────────────────────────────────────────────────
  const [pin, setPin] = useState('')
  const [who, setWho] = useState<Lookup | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState<{ id: string; name: string; kind: PunchKind; at: string; photo: boolean } | null>(null)

  useEffect(() => {
    if (!done && !who) return
    const t = setTimeout(() => { setDone(null); setWho(null); setPin(''); setMsg('') }, 45000)
    return () => clearTimeout(t)
  }, [done, who])

  async function lookup() {
    if (pin.length < 4) return
    setBusy(true); setMsg('')
    const { data, error } = await supabase.rpc('staff_punch_lookup', { p_business_id: businessId, p_pin: pin, p_tz: tz })
    setBusy(false)
    if (error || !data?.length) { setMsg('PIN incorrecto.'); setPin(''); return }
    setWho(data[0])
  }

  async function punch(kind: PunchKind) {
    setBusy(true); setMsg('')
    const { data, error } = await supabase.rpc('staff_punch', { p_business_id: businessId, p_pin: pin, p_kind: kind, p_tz: tz })
    setBusy(false)
    if (error || !data?.length) { setMsg(error?.message?.includes('No toca') ? 'Eso no toca ahora. Vuelve a poner tu PIN.' : 'No se pudo registrar. Revisa la conexión.'); return }
    const r = data[0]
    setDone({ id: r.punch_id, name: r.name, kind: r.kind as PunchKind, at: r.punched_at, photo: false })
    setWho(null); setPin('')
  }

  async function punchPhoto(file: File) {
    if (!done) return
    setBusy(true)
    try {
      const t = localParts(done.at, tz)
      const path = await uploadLooseImage(supabase, businessId, 'checadas', file, [`${done.name} · ${PUNCH_LABELS[done.kind]}`, `${t.date} ${t.time} · ${businessName}`])
      await supabase.from('staff_punches').update({ photo_path: path }).eq('id', done.id)
      setDone({ ...done, photo: true })
    } catch {
      setMsg('La checada quedó registrada, pero la foto no se pudo subir.')
    } finally {
      setBusy(false)
    }
  }

  const key = (k: string) => (
    <button key={k} type="button" disabled={busy}
      onClick={() => setPin((p) => k === '⌫' ? p.slice(0, -1) : p.length < 8 ? p + k : p)}
      className="h-16 rounded-2xl bg-card border border-border text-2xl font-bold flex items-center justify-center active:bg-secondary"
      aria-label={k === '⌫' ? 'Borrar' : k}>
      {k === '⌫' ? <Delete className="w-6 h-6" /> : k}
    </button>
  )

  // ─── Reporte (dueña) ─────────────────────────────────────────────────────
  const [unlocked, setUnlocked] = useState(false)
  const [ownerPin, setOwnerPin] = useState('')
  const [ownerMsg, setOwnerMsg] = useState('')
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees)
  const [withPin, setWithPin] = useState<Set<string>>(new Set())
  const [tolerance, setTolerance] = useState(initialTol)
  const today = localParts(new Date().toISOString(), tz).date
  const [anchor, setAnchor] = useState(today)
  const dates = useMemo(() => weekDates(anchor), [anchor])
  const [punches, setPunches] = useState<PunchRow[]>([])
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [newName, setNewName] = useState('')
  const [pinDraft, setPinDraft] = useState<Record<string, string>>({})

  async function unlock() {
    setOwnerMsg('')
    const { data: ok } = await supabase.rpc('check_owner_pin', { p_business_id: businessId, p_pin: ownerPin })
    if (!ok) { setOwnerMsg(hasOwnerPin ? 'PIN incorrecto.' : 'Primero crea el PIN de dueña en Cotizador.'); return }
    setUnlocked(true); setOwnerPin('')
  }

  useEffect(() => {
    if (!unlocked) return
    let cancel = false
    ;(async () => {
      const from = new Date(dates[0] + 'T00:00:00Z'); from.setUTCHours(from.getUTCHours() - 14)
      const to = new Date(dates[6] + 'T23:59:59Z'); to.setUTCHours(to.getUTCHours() + 14)
      const [{ data }, { data: pins }] = await Promise.all([
        supabase.from('staff_punches').select('id, employee_id, kind, punched_at, photo_path')
          .eq('business_id', businessId).gte('punched_at', from.toISOString()).lte('punched_at', to.toISOString())
          .order('punched_at'),
        supabase.rpc('employees_with_pin', { p_business_id: businessId }),
      ])
      if (cancel) return
      const rows = (data ?? []) as PunchRow[]
      setPunches(rows)
      setWithPin(new Set((pins ?? []) as string[]))
      setUrls(await signedUrls(supabase, rows.map((r) => r.photo_path ?? '').filter(Boolean)))
    })()
    return () => { cancel = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, dates])

  const nowIso = new Date().toISOString()
  const summaries = useMemo(() => employees.filter((e) => e.is_active)
    .map((e) => weekSummary(e, dates, punches, { today, now: nowIso, tz, toleranceMin: tolerance })),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [employees, dates, punches, today, tolerance, tz])

  async function saveSchedule(e: Employee, day: number, field: 'in' | 'out', value: string) {
    const cur = e.schedule[String(day)] ?? { in: '', out: '' }
    const next = { ...cur, [field]: value }
    const schedule: Schedule = { ...e.schedule }
    if (!next.in && !next.out) delete schedule[String(day)]
    else schedule[String(day)] = next as { in: string; out: string }
    setEmployees((prev) => prev.map((x) => x.id === e.id ? { ...x, schedule } : x))
    await supabase.from('employees').update({ schedule }).eq('id', e.id)
  }

  async function setEmployeePin(e: Employee) {
    const p = (pinDraft[e.id] ?? '').trim()
    const { error } = await supabase.rpc('set_employee_pin', { p_employee_id: e.id, p_pin: p })
    if (error) { setOwnerMsg(error.message.includes('otra persona') ? 'Ese PIN ya lo usa otra persona.' : error.message.includes('not allowed') ? 'Solo la cuenta de la dueña puede poner PIN.' : 'El PIN debe tener de 4 a 8 números.'); return }
    setWithPin((s) => new Set(s).add(e.id)); setPinDraft((d) => ({ ...d, [e.id]: '' })); setOwnerMsg(`PIN de ${e.name} guardado.`)
  }

  async function addEmployee() {
    const name = newName.trim()
    if (!name) return
    const { data, error } = await supabase.from('employees').insert({ business_id: businessId, name }).select('id, name, schedule, is_active').single()
    if (error || !data) { setOwnerMsg('No se pudo agregar.'); return }
    setEmployees((prev) => [...prev, { ...data, schedule: (data.schedule ?? {}) as Schedule }]); setNewName('')
  }

  async function saveTolerance(v: number) {
    setTolerance(v)
    await supabase.from('businesses').update({ late_tolerance_min: v }).eq('id', businessId)
  }

  function exportCsv() {
    const rows = [['Persona', 'Fecha', 'Día', 'Horario', 'Entrada', 'Salida', 'Descanso (min)', 'Horas', 'Estado', 'Retardo (min)']]
    for (const s of summaries) for (const d of s.days) {
      rows.push([s.employee.name, d.date, WEEKDAYS[weekdayOf(d.date)], d.scheduled ? `${d.scheduled.in}-${d.scheduled.out}` : '',
        d.entrada ?? '', d.salida ?? '', String(d.breakMin), fmtHours(d.workedMin), STATUS_LABELS[d.status], d.lateMin ? String(d.lateMin) : ''])
    }
    const csv = '﻿' + rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `checador_${dates[0]}_al_${dates[6]}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const photoFor = (empId: string, date: string) =>
    punches.filter((p) => p.employee_id === empId && p.photo_path && localParts(p.punched_at, tz).date === date)

  return (
    <div className="flex-1 p-4 md:p-6 space-y-6 bg-background overflow-y-auto">
      {/* Checar */}
      <section className="max-w-md mx-auto bg-secondary rounded-3xl p-5 space-y-4">
        <h2 className="font-display text-2xl text-primary text-center">Checar entrada o salida</h2>
        {done ? (
          <div className="text-center space-y-3">
            <div className="text-lg"><strong>{done.name}</strong></div>
            <div className="text-2xl font-bold text-primary">{PUNCH_LABELS[done.kind]} · {localParts(done.at, tz).time}</div>
            <div className="flex justify-center">
              {done.photo
                ? <span className="text-sm">Foto guardada.</span>
                : <QuickPhotoButton onFile={punchPhoto} busy={busy} label="Agregar foto (opcional)" />}
            </div>
            {msg && <p className="text-sm text-barro">{msg}</p>}
            <Button onClick={() => { setDone(null); setMsg('') }} className="h-12 w-full">Listo</Button>
          </div>
        ) : who ? (
          <div className="space-y-3 text-center">
            <div className="text-lg">Hola, <strong>{who.name}</strong></div>
            {who.last_kind && who.last_at && (
              <div className="text-sm text-muted-foreground">Último registro: {PUNCH_LABELS[who.last_kind as PunchKind]} a las {localParts(who.last_at, tz).time}</div>
            )}
            <div className="grid gap-2">
              {who.next_kinds.map((k) => (
                <button key={k} disabled={busy} onClick={() => punch(k as PunchKind)}
                  className={`h-16 rounded-2xl text-lg font-bold ${k === 'entrada' || k === 'regreso' ? 'bg-primary text-primary-foreground' : 'bg-barro text-white'}`}>
                  {PUNCH_LABELS[k as PunchKind]}
                </button>
              ))}
            </div>
            <button onClick={() => { setWho(null); setPin('') }} className="h-11 text-sm underline">No soy yo</button>
            {msg && <p className="text-sm text-barro">{msg}</p>}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="h-14 rounded-2xl bg-card border border-border flex items-center justify-center text-3xl tracking-[0.5em]" aria-live="polite">
              {pin.replace(/./g, '•') || <span className="text-base tracking-normal text-muted-foreground">Tu PIN</span>}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(key)}
              <span />
              {key('0')}
              {key('⌫')}
            </div>
            <Button onClick={lookup} disabled={busy || pin.length < 4} className="h-14 w-full text-lg">Continuar</Button>
            {msg && <p className="text-sm text-barro text-center">{msg}</p>}
            {employees.length === 0 && <p className="text-xs text-muted-foreground text-center">Todavía no hay personal dado de alta. La dueña lo agrega abajo.</p>}
          </div>
        )}
      </section>

      {/* Reporte (dueña) */}
      {!unlocked ? (
        <section className="max-w-md mx-auto bg-card border border-border rounded-2xl p-4 space-y-2">
          <div className="flex items-center gap-2 font-bold text-primary"><Lock className="w-4 h-4" /> Reporte y personal (solo dueña)</div>
          <div className="flex gap-2">
            <label htmlFor="owner-pin" className="sr-only">PIN de dueña</label>
            <input id="owner-pin" type="password" inputMode="numeric" value={ownerPin} onChange={(e) => setOwnerPin(e.target.value)} placeholder="PIN de dueña"
              className="flex-1 h-12 rounded-xl border border-border bg-background px-3" />
            <Button onClick={unlock} className="h-12">Abrir</Button>
          </div>
          {ownerMsg && <p className="text-sm text-barro">{ownerMsg}</p>}
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-primary text-lg mr-auto">Semana del {dates[0].slice(8)}/{dates[0].slice(5, 7)} al {dates[6].slice(8)}/{dates[6].slice(5, 7)}</h2>
            <button onClick={() => setAnchor(addDaysIso(anchor, -7))} aria-label="Semana anterior" className="h-11 w-11 rounded-lg border border-border flex items-center justify-center"><ChevronLeft className="w-5 h-5" /></button>
            <button onClick={() => setAnchor(today)} className="h-11 px-3 rounded-lg border border-border text-sm font-semibold">Esta semana</button>
            <button onClick={() => setAnchor(addDaysIso(anchor, 7))} aria-label="Semana siguiente" className="h-11 w-11 rounded-lg border border-border flex items-center justify-center"><ChevronRight className="w-5 h-5" /></button>
            <button onClick={exportCsv} className="h-11 px-3 rounded-lg border border-primary text-primary text-sm font-semibold flex items-center gap-1.5"><Download className="w-4 h-4" /> Excel (CSV)</button>
            <button onClick={() => setUnlocked(false)} className="h-11 px-3 rounded-lg bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-1.5"><Lock className="w-4 h-4" /> Cerrar</button>
          </div>
          {ownerMsg && <p className="text-sm bg-secondary rounded-xl px-3 py-2">{ownerMsg}</p>}

          {summaries.map((s) => (
            <div key={s.employee.id} className="bg-card border border-border rounded-2xl p-4 space-y-2 overflow-x-auto">
              <div className="flex flex-wrap gap-x-4 gap-y-1 items-baseline">
                <h3 className="font-bold text-lg">{s.employee.name}</h3>
                <span className="text-sm">Horas: <strong>{fmtHours(s.workedMin)}</strong> de {fmtHours(s.scheduledMin)}</span>
                <span className={`text-sm ${s.retardos ? 'text-barro font-semibold' : ''}`}>Retardos: {s.retardos}</span>
                <span className={`text-sm ${s.faltas ? 'text-barro font-semibold' : ''}`}>Faltas: {s.faltas}</span>
                {s.sinSalida > 0 && <span className="text-sm text-barro font-semibold">Sin salida: {s.sinSalida}</span>}
              </div>
              <table className="w-full text-sm min-w-[640px]">
                <thead><tr className="text-left text-xs text-muted-foreground">
                  <th className="py-1">Día</th><th>Horario</th><th>Entrada</th><th>Salida</th><th>Descanso</th><th>Horas</th><th>Estado</th><th>Fotos</th>
                </tr></thead>
                <tbody>
                  {s.days.map((d) => (
                    <tr key={d.date} className="border-t border-border">
                      <td className="py-1.5">{WEEKDAYS[weekdayOf(d.date)]} {d.date.slice(8)}</td>
                      <td>{d.scheduled ? `${d.scheduled.in}–${d.scheduled.out}` : '—'}</td>
                      <td>{d.entrada ?? ''}</td>
                      <td>{d.salida ?? ''}</td>
                      <td>{d.breakMin ? `${d.breakMin} min` : ''}</td>
                      <td>{d.workedMin ? fmtHours(d.workedMin) : ''}</td>
                      <td className={['retardo', 'falta', 'sin_salida'].includes(d.status) ? 'text-barro font-semibold' : ''}>
                        {STATUS_LABELS[d.status]}{d.lateMin ? ` (${d.lateMin} min)` : ''}
                      </td>
                      <td className="flex gap-1 py-1">
                        {photoFor(s.employee.id, d.date).map((p) => urls[p.photo_path!] && (
                          <a key={p.id} href={urls[p.photo_path!]} target="_blank" rel="noreferrer" aria-label={`Foto de ${PUNCH_LABELS[p.kind]}`}
                            className="h-8 w-8 rounded border border-border flex items-center justify-center"><Camera className="w-4 h-4" /></a>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
            <h3 className="font-bold text-primary">Personal, horarios y PIN</h3>
            <label className="text-xs text-muted-foreground block">Tolerancia antes de contar retardo (minutos)
              <input type="number" min={0} max={120} defaultValue={tolerance}
                onBlur={(e) => { const v = Math.round(Number(e.target.value)); if (v >= 0 && v !== tolerance) saveTolerance(v) }}
                className="block mt-1 w-28 h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground" />
            </label>
            {employees.filter((e) => e.is_active).map((e) => (
              <div key={e.id} className="border-t border-border pt-3 space-y-2">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="font-semibold mr-auto">{e.name} <span className="text-xs text-muted-foreground">{withPin.has(e.id) ? '· tiene PIN' : '· sin PIN'}</span></div>
                  <label className="text-xs text-muted-foreground">{withPin.has(e.id) ? 'Cambiar PIN' : 'Poner PIN'}
                    <input type="password" inputMode="numeric" value={pinDraft[e.id] ?? ''} onChange={(ev) => setPinDraft((d) => ({ ...d, [e.id]: ev.target.value }))}
                      className="block mt-1 w-32 h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground" />
                  </label>
                  <Button onClick={() => setEmployeePin(e)} disabled={!isOwner} className="h-11">Guardar PIN</Button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {[1, 2, 3, 4, 5, 6, 0].map((day) => {
                    const sch = e.schedule[String(day)]
                    return (
                      <div key={day} className="text-xs bg-secondary rounded-lg p-2 space-y-1">
                        <div className="font-semibold">{WEEKDAYS[day]}</div>
                        <label className="block">Entra
                          <input type="time" defaultValue={sch?.in ?? ''} onBlur={(ev) => saveSchedule(e, day, 'in', ev.target.value)}
                            className="block w-full h-9 rounded border border-border bg-background px-1" />
                        </label>
                        <label className="block">Sale
                          <input type="time" defaultValue={sch?.out ?? ''} onBlur={(ev) => saveSchedule(e, day, 'out', ev.target.value)}
                            className="block w-full h-9 rounded border border-border bg-background px-1" />
                        </label>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
            <div className="flex gap-2 border-t border-border pt-3">
              <label htmlFor="new-emp" className="sr-only">Nombre</label>
              <input id="new-emp" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nombre de la persona"
                className="flex-1 h-11 rounded-lg border border-border bg-background px-3 text-sm" />
              <Button onClick={addEmployee} className="h-11 gap-1.5"><Plus className="w-4 h-4" /> Agregar</Button>
            </div>
            <p className="text-xs text-muted-foreground">Día sin horario = descanso. Una checada en día de descanso cuenta como día extra.</p>
          </div>
        </section>
      )}
    </div>
  )
}
