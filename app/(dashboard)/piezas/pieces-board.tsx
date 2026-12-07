'use client'

import { useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Search, Flame, MessageCircle, Camera, Printer, ListOrdered } from 'lucide-react'
import { PiecePhotosPanel } from '@/components/arcilla/piece-photos-panel'
import { pieceLabelLines } from '@/lib/photos'
import { printPieceCards } from '@/lib/print-card'
import {
  PIECE_STATES, KILN_COST_PER_FIRING, KILN_PLACE, DELIVERY_TEXT_CUSTOMER, HOLD_DAYS,
  fmtDate, todayIso, daysBetween, whatsappLink, type PieceStatus,
  deliveryInfo, estimatedFiring, firingLabel, fmtOrder, type PieceSettings,
} from '@/lib/arcilla'

interface Piece {
  id: string; folio: string | null; piece_name: string; customer_name: string | null; customer_phone: string | null
  status: string; painted_at: string; due_internal: string | null; celebration_date: string | null
  ready_at: string | null; hold_until: string | null; notified_at: string | null; balance_due: number; firing_id: string | null
  client_id: string | null; transaction_id: string | null; firing_order: number | null; piece_photos?: { count: number }[]
}
interface Firing { id: string; fired_on: string; place: string; cost: number }

const NEXT: Record<string, PieceStatus | null> = { pintada: 'en_horno', en_horno: 'lista', lista: 'entregada', entregada: null }
const NEXT_LABEL: Record<string, string> = { pintada: 'Pasar a horno', en_horno: 'Marcar lista', lista: 'Entregar' }

export function PiecesBoard({ businessId, businessName, pieces: initial, firings: initialFirings, settings: initialSettings }: {
  businessId: string; businessName: string; pieces: Piece[]; firings: Firing[]; settings: PieceSettings
}) {
  const supabase = createClient()
  const [pieces, setPieces] = useState<Piece[]>(initial)
  const [firings, setFirings] = useState<Firing[]>(initialFirings)
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [firingDate, setFiringDate] = useState(todayIso())
  const [msg, setMsg] = useState('')
  const [photoPiece, setPhotoPiece] = useState<Piece | null>(null)
  const [settings, setSettings] = useState<PieceSettings>(initialSettings)
  const [showSettings, setShowSettings] = useState(false)
  const today = todayIso()

  /** Kiln queue: painted pieces by firing order. Position 1 goes first. */
  const queuePos = useMemo(() => {
    const m = new Map<string, number>()
    pieces.filter((p) => p.status === 'pintada')
      .sort((a, b) => (a.firing_order ?? 1e9) - (b.firing_order ?? 1e9))
      .forEach((p, i) => m.set(p.id, i + 1))
    return m
  }, [pieces])

  function firingText(p: Piece) {
    const pos = queuePos.get(p.id)
    if (!pos) return p.status === 'pintada' ? '' : 'ya pasó por el horno'
    return `${firingLabel(estimatedFiring(pos, settings.kiln_capacity))} (lugar ${pos} en la cola)`
  }

  function labelFor(p: Piece) {
    return pieceLabelLines(p, deliveryInfo(p.painted_at, settings).text, firingText(p))
  }

  function printCards(list: Piece[]) {
    printPieceCards(list.map((p) => { const l = labelFor(p); return { title: l[0], lines: l.slice(1) } }))
  }

  function selectNextFiring() {
    const next = pieces.filter((p) => queuePos.has(p.id))
      .sort((a, b) => queuePos.get(a.id)! - queuePos.get(b.id)!)
      .slice(0, settings.kiln_capacity)
    setSelected(new Set(next.map((p) => p.id)))
  }

  async function saveSettings(patch: Partial<PieceSettings>) {
    const next = { ...settings, ...patch }
    setSettings(next)
    const { error } = await supabase.from('businesses').update(patch).eq('id', businessId)
    if (error) setMsg('No se pudo guardar el ajuste.')
  }

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return pieces
    return pieces.filter((p) => [p.folio, p.piece_name, p.customer_name, p.customer_phone].some((v) => (v ?? '').toLowerCase().includes(s)))
  }, [pieces, q])

  const readyNotNotified = pieces.filter((p) => p.status === 'lista' && !p.notified_at).length
  const holdSoon = pieces.filter((p) => p.status === 'lista' && p.hold_until && daysBetween(today, p.hold_until) <= 5).length
  const toFire = pieces.filter((p) => p.status === 'pintada').length

  async function update(id: string, patch: Partial<Omit<Piece, 'piece_photos'>>) {
    const { data, error } = await supabase.from('pieces').update(patch).eq('id', id)
      .select('id, folio, piece_name, customer_name, customer_phone, status, painted_at, due_internal, celebration_date, ready_at, hold_until, notified_at, balance_due, firing_id, client_id, transaction_id, firing_order, piece_photos(count)')
      .single()
    if (error || !data) { setMsg('No se pudo guardar. Revisa la conexión.'); return }
    setPieces((prev) => prev.map((p) => p.id === id ? data : p))
  }

  function setPhotoCount(id: string, count: number) {
    setPieces((prev) => prev.map((p) => p.id === id ? { ...p, piece_photos: [{ count }] } : p))
  }

  /** Advance the piece and open its photo sheet so the stage can be documented. */
  async function advance(p: Piece) {
    const next = NEXT[p.status]
    if (!next) return
    await update(p.id, { status: next })
    setPhotoPiece({ ...p, status: next })
  }

  async function fireSelected() {
    const ids = Array.from(selected)
    if (ids.length === 0) return
    const { data: f, error } = await supabase.from('firings')
      .insert({ business_id: businessId, fired_on: firingDate, cost: KILN_COST_PER_FIRING, place: KILN_PLACE })
      .select('id, fired_on, place, cost').single()
    if (error || !f) { setMsg('No se pudo crear la quema.'); return }
    setFirings((prev) => [f, ...prev])
    const { error: e2 } = await supabase.from('pieces').update({ status: 'en_horno', firing_id: f.id }).in('id', ids)
    if (e2) { setMsg('La quema se creó pero no se movieron las piezas.'); return }
    setPieces((prev) => prev.map((p) => selected.has(p.id) ? { ...p, status: 'en_horno', firing_id: f.id } : p))
    setSelected(new Set())
    setMsg(`Quema del ${fmtDate(firingDate)} con ${ids.length} piezas · ${KILN_COST_PER_FIRING.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })}`)
  }

  function readyMessage(p: Piece) {
    const hold = p.hold_until ?? (p.ready_at ? p.ready_at : today)
    return `Hola ${p.customer_name ?? ''}, tu pieza ${p.piece_name} (folio ${p.folio}) ya está lista en ${businessName}. ` +
      `Te la guardamos ${HOLD_DAYS} días, hasta el ${fmtDate(hold)}.` +
      (p.balance_due > 0 ? ` Saldo pendiente: $${p.balance_due}.` : '') + ' ¡Te esperamos!'
  }

  return (
    <div className="flex-1 p-4 md:p-6 space-y-4 bg-background overflow-y-auto">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-primary text-primary-foreground p-4">
          <div className="text-sm opacity-85">Pintadas, por quemar</div>
          <div className="text-2xl font-bold">{toFire} piezas</div>
          <div className="text-xs opacity-85">Horno en casa · ${KILN_COST_PER_FIRING} por quema</div>
        </div>
        <div className="rounded-2xl bg-card border border-border p-4">
          <div className="text-sm text-muted-foreground">Listas sin avisar</div>
          <div className="text-2xl font-bold">{readyNotNotified}</div>
        </div>
        <div className="rounded-2xl bg-card border border-border p-4">
          <div className="text-sm text-muted-foreground">Guarda vence en 5 días o menos</div>
          <div className={`text-2xl font-bold ${holdSoon ? 'text-barro' : ''}`}>{holdSoon}</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-end">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="buscar-folio" className="sr-only">Buscar</label>
          <input id="buscar-folio" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Folio, nombre o teléfono"
            className="w-full h-12 rounded-xl border border-border bg-card pl-9 pr-3 text-sm" />
        </div>
        <label className="text-xs text-muted-foreground">Fecha de quema
          <input type="date" value={firingDate} onChange={(e) => setFiringDate(e.target.value)} className="block mt-1 h-12 rounded-xl border border-border bg-card px-3 text-sm text-foreground" />
        </label>
        <button onClick={selectNextFiring} disabled={toFire === 0}
          className="h-12 px-4 rounded-xl border border-primary text-primary text-sm font-semibold flex items-center gap-2 disabled:opacity-50">
          <ListOrdered className="w-4 h-4" /> Elegir las siguientes {Math.min(toFire, settings.kiln_capacity)}
        </button>
        <Button onClick={fireSelected} disabled={selected.size === 0} className="h-12 gap-2">
          <Flame className="w-4 h-4" /> Meter {selected.size || ''} al horno
        </Button>
      </div>
      {msg && <p className="text-sm bg-secondary rounded-xl px-4 py-2">{msg}</p>}

      <div className="text-sm">
        <button onClick={() => setShowSettings((v) => !v)} className="text-primary font-semibold underline underline-offset-2 h-11">
          Entrega y quema: {settings.delivery_days} días internos, al cliente hasta {settings.delivery_days_max}, {settings.kiln_capacity} piezas por quema · {showSettings ? 'cerrar' : 'cambiar'}
        </button>
        {showSettings && (
          <div className="flex flex-wrap gap-3 bg-card border border-border rounded-xl p-3 mt-1">
            {([
              ['delivery_days', 'Días internos para entregar'],
              ['delivery_days_max', 'Al cliente se le dice hasta (días)'],
              ['kiln_capacity', 'Piezas que caben en una quema'],
            ] as [keyof PieceSettings, string][]).map(([k, label]) => (
              <label key={k} className="text-xs text-muted-foreground">{label}
                <input type="number" min={1} defaultValue={settings[k]}
                  onBlur={(e) => { const v = Math.round(Number(e.target.value)); if (v > 0 && v !== settings[k]) saveSettings({ [k]: v }) }}
                  className="block mt-1 w-40 h-11 rounded-lg border border-border bg-background px-3 text-sm text-foreground" />
              </label>
            ))}
            <p className="text-xs text-muted-foreground w-full">La fecha interna se calcula al registrar la pieza; cambiar los días aplica a las piezas nuevas. Piezas por quema es un promedio para estimar: depende del tamaño de las piezas.</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {PIECE_STATES.map(({ status, label }) => {
          const list = filtered.filter((p) => p.status === status)
          if (status === 'pintada') list.sort((a, b) => (a.firing_order ?? 1e9) - (b.firing_order ?? 1e9))
          return (
            <section key={status} className="bg-secondary rounded-2xl p-3 space-y-2 min-h-[200px]">
              <div className="flex justify-between items-center px-1">
                <h2 className="font-bold text-primary">{label}</h2>
                <span className="text-xs text-muted-foreground">{list.length}</span>
              </div>
              {list.map((p) => {
                const late = p.status !== 'entregada' && p.status !== 'lista' && p.due_internal && p.due_internal < today
                const holdLeft = p.hold_until ? daysBetween(today, p.hold_until) : null
                const celebrationRisk = p.celebration_date && p.due_internal && p.due_internal > p.celebration_date
                return (
                  <article key={p.id} className="bg-card border border-border rounded-xl p-3 space-y-1">
                    <div className="flex items-start gap-2">
                      {p.status === 'pintada' && (
                        <input type="checkbox" aria-label={`Seleccionar ${p.folio} para la quema`} className="mt-1 w-5 h-5"
                          checked={selected.has(p.id)}
                          onChange={(e) => setSelected((prev) => { const n = new Set(prev); if (e.target.checked) n.add(p.id); else n.delete(p.id); return n })} />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-primary tracking-wide">{fmtOrder(p.firing_order)} · {p.folio}</div>
                        <div className="font-semibold">{p.piece_name}</div>
                        <div className="text-sm text-muted-foreground">{p.customer_name ?? 'Sin nombre'}{p.customer_phone ? ` · ${p.customer_phone}` : ''}</div>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Pintada {fmtDate(p.painted_at)} · entrega interna {fmtDate(p.due_internal)} · al cliente {deliveryInfo(p.painted_at, settings).text}
                    </div>
                    {p.status === 'pintada' && <div className="text-xs font-semibold">Quema: {firingText(p)}</div>}
                    {late && <div className="text-xs font-semibold text-barro">Atrasada: ya pasó la fecha interna</div>}
                    {celebrationRisk && <div className="text-xs font-semibold text-barro">Celebración {fmtDate(p.celebration_date)}: puede no llegar</div>}
                    {p.status === 'lista' && (
                      <div className={`text-xs font-semibold ${holdLeft !== null && holdLeft <= 5 ? 'text-barro' : 'text-muted-foreground'}`}>
                        Guarda hasta {fmtDate(p.hold_until)}{p.notified_at ? ` · avisado ${fmtDate(p.notified_at)}` : ' · sin avisar'}
                      </div>
                    )}
                    {p.balance_due > 0 && <div className="text-xs font-semibold">Saldo pendiente ${p.balance_due}</div>}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button onClick={() => printCards([p])} aria-label={`Imprimir tarjeta de ${p.folio}`}
                        className="h-11 w-11 rounded-lg border border-border flex items-center justify-center">
                        <Printer className="w-4 h-4" />
                      </button>
                      <button onClick={() => setPhotoPiece(p)} aria-label={`Fotos de ${p.folio}`}
                        className="h-11 px-3 rounded-lg border border-border text-sm font-semibold flex items-center gap-1.5">
                        <Camera className="w-4 h-4" /> Fotos{p.piece_photos?.[0]?.count ? ` (${p.piece_photos[0].count})` : ''}
                      </button>
                      {p.status === 'lista' && (
                        <a href={whatsappLink(p.customer_phone, readyMessage(p))} target="_blank" rel="noreferrer"
                          onClick={() => update(p.id, { notified_at: new Date().toISOString() })}
                          className="h-11 px-3 rounded-lg border border-primary text-primary text-sm font-semibold flex items-center gap-1.5">
                          <MessageCircle className="w-4 h-4" /> Avisar
                        </a>
                      )}
                      {NEXT[p.status] && (
                        <button onClick={() => advance(p)}
                          className="h-11 px-3 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
                          {NEXT_LABEL[p.status]}
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </section>
          )
        })}
      </div>

      {photoPiece && (
        <PiecePhotosPanel
          businessId={businessId}
          piece={photoPiece}
          labelLines={labelFor(photoPiece)}
          onClose={() => setPhotoPiece(null)}
          onCountChange={setPhotoCount}
        />
      )}

      <p className="text-xs text-muted-foreground">
        Fecha interna: 15 días desde que se pinta. Al cliente se le dice {DELIVERY_TEXT_CUSTOMER}. Guarda: {HOLD_DAYS} días desde que está lista.
        {firings[0] && ` Última quema: ${fmtDate(firings[0].fired_on)} en ${firings[0].place}.`}
      </p>
    </div>
  )
}
