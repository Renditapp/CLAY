'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/utils'
import { Printer } from 'lucide-react'
import { PAY_METHODS, CASH_DENOMINATIONS, MP_FEE, payLabel, fmtDate } from '@/lib/arcilla'
import type { Json } from '@/lib/supabase/database.types'

interface Shift { id: string; opened_by: string; opened_at: string; opening_float: number }
interface Tx { id: string; amount: number; payment_method: string; payments: Json; tip: number; barra_amount: number; ceramica_amount: number }
interface Movement { id: string; type: string; amount: number; reason: string; created_at: string }
interface Closed {
  id: string; opened_by: string; opened_at: string; closed_at: string | null; closed_by: string | null; opening_float: number
  expected_cash: number | null; counted_cash: number | null; difference: number | null; notes: string | null
}

const time = (iso: string) => new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function CashShift({ businessId, businessName, shift, transactions, movements: initialMovements, piecesCount, closedShifts }: {
  businessId: string; businessName: string; shift: Shift | null; transactions: Tx[]; movements: Movement[]; piecesCount: number; closedShifts: Closed[]
}) {
  const supabase = createClient()
  const router = useRouter()
  const money = (n: number) => formatCurrency(n, 'MXN')
  const [openedBy, setOpenedBy] = useState('')
  const [float, setFloat] = useState('1000')
  const [movements, setMovements] = useState<Movement[]>(initialMovements)
  const [movType, setMovType] = useState<'in' | 'out'>('out')
  const [movAmount, setMovAmount] = useState('')
  const [movReason, setMovReason] = useState('')
  const [count, setCount] = useState<Record<number, string>>({})
  const [closedBy, setClosedBy] = useState('')
  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const summary = useMemo(() => {
    const byMethod: Record<string, number> = {}
    let total = 0, tips = 0, barra = 0, ceramica = 0
    for (const t of transactions) {
      total += Number(t.amount); tips += Number(t.tip); barra += Number(t.barra_amount); ceramica += Number(t.ceramica_amount)
      const pays = Array.isArray(t.payments) ? (t.payments as { method: string; amount: number }[]) : []
      if (pays.length) for (const p of pays) byMethod[p.method] = (byMethod[p.method] ?? 0) + Number(p.amount)
      else byMethod[t.payment_method] = (byMethod[t.payment_method] ?? 0) + Number(t.amount)
    }
    const mp = (byMethod.mp_point ?? 0) + (byMethod.mp_qr ?? 0) + (byMethod.card ?? 0)
    return { byMethod, total, tips, barra, ceramica, tickets: transactions.length, mpFee: Math.round(mp * MP_FEE) }
  }, [transactions])

  const ins = movements.filter((m) => m.type === 'in').reduce((s, m) => s + Number(m.amount), 0)
  const outs = movements.filter((m) => m.type === 'out').reduce((s, m) => s + Number(m.amount), 0)
  const expected = (shift ? Number(shift.opening_float) : 0) + (summary.byMethod.cash ?? 0) + ins - outs
  const counted = CASH_DENOMINATIONS.reduce((s, d) => s + d * (Number(count[d]) || 0), 0)
  const difference = counted - expected

  async function openShift() {
    if (!openedBy.trim()) { setMsg('Escribe quién abre el turno.'); return }
    setBusy(true)
    const { error } = await supabase.from('cash_shifts').insert({ business_id: businessId, opened_by: openedBy.trim(), opening_float: Number(float) || 0 })
    setBusy(false)
    if (error) { setMsg('No se pudo abrir el turno. ¿Ya hay uno abierto?'); return }
    router.refresh()
  }

  async function addMovement() {
    if (!shift || !(Number(movAmount) > 0) || !movReason.trim()) { setMsg('Escribe monto y motivo.'); return }
    const { data, error } = await supabase.from('cash_movements')
      .insert({ business_id: businessId, shift_id: shift.id, type: movType, amount: Number(movAmount), reason: movReason.trim() })
      .select('id, type, amount, reason, created_at').single()
    if (error || !data) { setMsg('No se pudo guardar el movimiento.'); return }
    setMovements((prev) => [...prev, data]); setMovAmount(''); setMovReason(''); setMsg('')
  }

  async function closeShift() {
    if (!shift) return
    if (!closedBy.trim()) { setMsg('Escribe quién hace el corte.'); return }
    if (Math.abs(difference) > 0.5 && !notes.trim()) { setMsg('Hay diferencia: explícala en la nota antes de cerrar.'); return }
    setBusy(true)
    const { error } = await supabase.from('cash_shifts').update({
      status: 'closed', closed_at: new Date().toISOString(), closed_by: closedBy.trim(),
      expected_cash: expected, counted_cash: counted, difference, notes: notes.trim() || null,
      count_detail: Object.fromEntries(CASH_DENOMINATIONS.map((d) => [String(d), Number(count[d]) || 0])),
    }).eq('id', shift.id)
    setBusy(false)
    if (error) { setMsg('No se pudo cerrar el turno.'); return }
    window.print()
    router.refresh()
  }

  if (!shift) {
    return (
      <div className="flex-1 p-4 md:p-6 bg-background space-y-6 overflow-y-auto">
        <form onSubmit={(e) => { e.preventDefault(); openShift() }} className="max-w-md bg-card border border-border rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-2xl text-primary">Abrir turno</h2>
          <label className="block text-sm font-medium">¿Quién abre?
            <input value={openedBy} onChange={(e) => setOpenedBy(e.target.value)} placeholder="Nombre" className="w-full mt-1 h-12 rounded-xl border border-border bg-background px-3" />
          </label>
          <label className="block text-sm font-medium">Fondo de caja ($)
            <input type="number" min={0} value={float} onChange={(e) => setFloat(e.target.value)} className="w-full mt-1 h-12 rounded-xl border border-border bg-background px-3" />
          </label>
          {msg && <p className="text-sm text-barro">{msg}</p>}
          <Button type="submit" disabled={busy} className="w-full h-12">Abrir turno</Button>
        </form>
        <ClosedList shifts={closedShifts} money={money} />
      </div>
    )
  }

  return (
    <div className="flex-1 p-4 md:p-6 bg-background space-y-4 overflow-y-auto print:p-0">
      <div className="hidden print:block text-center">
        <div className="font-display text-2xl">{businessName}</div>
        <div>Corte Z · {time(new Date().toISOString())}</div>
      </div>
      <p className="text-sm text-muted-foreground">Turno abierto por <strong>{shift.opened_by}</strong> · {time(shift.opened_at)} · fondo {money(Number(shift.opening_float))}</p>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Stat dark label="Ventas del turno" value={money(summary.total)} />
        <Stat label="Barra" value={money(summary.barra)} />
        <Stat label="Cerámica" value={money(summary.ceramica)} />
        <Stat label="Tickets · promedio" value={`${summary.tickets} · ${money(summary.tickets ? Math.round(summary.total / summary.tickets) : 0)}`} />
        <Stat label="Piezas pintadas" value={String(piecesCount)} />
      </div>

      <div className="flex flex-col lg:flex-row gap-4">
        <section className="flex-1 bg-card border border-border rounded-2xl p-5 space-y-1">
          <h2 className="font-bold text-primary mb-2">Por forma de pago</h2>
          {PAY_METHODS.map((m) => (
            <Row key={m.method} label={`${m.label} · ${m.hint}`} value={money(summary.byMethod[m.method] ?? 0)} />
          ))}
          {Object.keys(summary.byMethod).filter((k) => !PAY_METHODS.some((m) => m.method === k)).map((k) => (
            <Row key={k} label={payLabel(k)} value={money(summary.byMethod[k])} />
          ))}
          <Row muted label="Comisión Mercado Pago estimada (3.5%)" value={`− ${money(summary.mpFee)}`} />
          <Row muted label="Propinas (incluidas en ventas)" value={money(summary.tips)} />

          <h2 className="font-bold text-primary pt-4 mb-2">Entradas y salidas de efectivo</h2>
          {movements.map((m) => (
            <Row key={m.id} label={`${m.type === 'in' ? 'Entrada' : 'Salida'} · ${m.reason}`} value={`${m.type === 'in' ? '+' : '−'} ${money(Number(m.amount))}`} />
          ))}
          <form onSubmit={(e) => { e.preventDefault(); addMovement() }} className="flex flex-wrap gap-2 pt-2 print:hidden">
            <select aria-label="Tipo" value={movType} onChange={(e) => setMovType(e.target.value as 'in' | 'out')} className="h-12 rounded-xl border border-border bg-background px-3">
              <option value="out">Salida</option>
              <option value="in">Entrada</option>
            </select>
            <input aria-label="Monto" type="number" min={0} value={movAmount} onChange={(e) => setMovAmount(e.target.value)} placeholder="$" className="h-12 w-24 rounded-xl border border-border bg-background px-3" />
            <input aria-label="Motivo" value={movReason} onChange={(e) => setMovReason(e.target.value)} placeholder="Motivo (leche, hielo…)" className="h-12 flex-1 min-w-[140px] rounded-xl border border-border bg-background px-3" />
            <Button type="submit" variant="outline" className="h-12">Agregar</Button>
          </form>
        </section>

        <section className="lg:w-[420px] bg-card border border-border rounded-2xl p-5 space-y-2">
          <h2 className="font-bold text-primary">Conteo de efectivo</h2>
          <div className="grid grid-cols-2 gap-2">
            {CASH_DENOMINATIONS.map((d) => (
              <label key={d} className="flex items-center gap-2 text-sm">
                <span className="w-14">${d}</span>
                <input type="number" min={0} inputMode="numeric" value={count[d] ?? ''} onChange={(e) => setCount((c) => ({ ...c, [d]: e.target.value }))}
                  className="h-11 w-16 rounded-lg border border-border bg-background px-2 text-center" />
                <span className="text-xs text-muted-foreground">{money(d * (Number(count[d]) || 0))}</span>
              </label>
            ))}
          </div>
          <div className="border-t border-border pt-2 space-y-1">
            <Row label="Esperado (fondo + efectivo + entradas − salidas)" value={money(expected)} />
            <Row label="Contado" value={money(counted)} />
            <div className="flex justify-between items-baseline">
              <span className="font-bold">Diferencia</span>
              <span className={`text-2xl font-bold ${Math.abs(difference) > 0.5 ? 'text-barro' : 'text-primary'}`}>{difference >= 0 ? '' : '− '}{money(Math.abs(difference))}</span>
            </div>
          </div>
          <label className="block text-sm font-medium print:hidden">¿Quién hace el corte?
            <input value={closedBy} onChange={(e) => setClosedBy(e.target.value)} className="w-full mt-1 h-11 rounded-xl border border-border bg-background px-3" />
          </label>
          <label className="block text-sm font-medium">Nota del corte
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Explica la diferencia si la hay" className="w-full mt-1 h-11 rounded-xl border border-border bg-background px-3" />
          </label>
          {msg && <p className="text-sm text-barro">{msg}</p>}
          <Button onClick={closeShift} disabled={busy} className="w-full h-14 text-base bg-barro hover:bg-barro/90 text-white gap-2 print:hidden">
            <Printer className="w-4 h-4" /> Cerrar turno e imprimir corte Z
          </Button>
        </section>
      </div>
    </div>
  )
}

function Stat({ label, value, dark }: { label: string; value: string; dark?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ${dark ? 'bg-primary text-primary-foreground' : 'bg-card border border-border'}`}>
      <div className={`text-sm ${dark ? 'opacity-85' : 'text-muted-foreground'}`}>{label}</div>
      <div className="text-xl font-bold">{value}</div>
    </div>
  )
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 py-1.5 border-b border-secondary ${muted ? 'text-sm text-muted-foreground' : ''}`}>
      <span>{label}</span><span className="font-semibold whitespace-nowrap">{value}</span>
    </div>
  )
}

function ClosedList({ shifts, money }: { shifts: Closed[]; money: (n: number) => string }) {
  if (!shifts.length) return null
  return (
    <section className="bg-card border border-border rounded-2xl p-5 max-w-3xl">
      <h2 className="font-bold text-primary mb-2">Cortes anteriores</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-muted-foreground"><th className="py-1 pr-3">Cierre</th><th className="pr-3">Quién</th><th className="pr-3">Esperado</th><th className="pr-3">Contado</th><th>Diferencia</th></tr></thead>
          <tbody>
            {shifts.map((s) => (
              <tr key={s.id} className="border-t border-secondary">
                <td className="py-1.5 pr-3">{s.closed_at ? fmtDate(s.closed_at) + ' ' + new Date(s.closed_at).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }) : ''}</td>
                <td className="pr-3">{s.closed_by}</td>
                <td className="pr-3">{money(Number(s.expected_cash ?? 0))}</td>
                <td className="pr-3">{money(Number(s.counted_cash ?? 0))}</td>
                <td className={Math.abs(Number(s.difference ?? 0)) > 0.5 ? 'text-barro font-semibold' : ''}>{money(Number(s.difference ?? 0))}{s.notes ? ` · ${s.notes}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
