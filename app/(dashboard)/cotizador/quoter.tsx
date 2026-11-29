'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/utils'
import { Search, Lock, Unlock, Minus, Plus, MessageCircle } from 'lucide-react'
import { realMargin, DELIVERY_TEXT_CUSTOMER, KILN_COST_PER_FIRING, whatsappLink } from '@/lib/arcilla'

interface Piece {
  id: string; name: string; price: number; category: string | null; kind: string
  piece_code: string | null; size_label: string | null; min_qty: number | null
}

export function Quoter({ businessId, businessName, isOwner, hasPin: initialHasPin, pieces }: {
  businessId: string; businessName: string; isOwner: boolean; hasPin: boolean; pieces: Piece[]
}) {
  const supabase = createClient()
  const money = (n: number) => formatCurrency(n, 'MXN')
  const [q, setQ] = useState('')
  const [selId, setSelId] = useState(pieces[0]?.id ?? '')
  const [qty, setQty] = useState(15)
  const [deposit, setDeposit] = useState(0.5)
  const [hasPin, setHasPin] = useState(initialHasPin)
  const [pin, setPin] = useState('')
  const [costs, setCosts] = useState<Record<string, number | null> | null>(null)
  const [pinMsg, setPinMsg] = useState('')

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? pieces.filter((p) => p.name.toLowerCase().includes(s) || (p.piece_code ?? '').toLowerCase().includes(s)) : pieces
  }, [pieces, q])
  const sel = pieces.find((p) => p.id === selId) ?? list[0]
  const total = sel ? sel.price * qty : 0
  const cost = sel && costs ? costs[sel.id] ?? null : null
  const m = sel && cost !== null ? realMargin(sel.price, cost) : null

  async function unlock() {
    setPinMsg('')
    if (!hasPin) {
      const { error } = await supabase.rpc('set_owner_pin', { p_business_id: businessId, p_pin: pin })
      if (error) { setPinMsg(isOwner ? 'El PIN debe tener al menos 4 dígitos.' : 'Solo la dueña puede crear el PIN.'); return }
      setHasPin(true)
    } else {
      const { data: ok } = await supabase.rpc('check_owner_pin', { p_business_id: businessId, p_pin: pin })
      if (!ok) { setPinMsg('PIN incorrecto.'); return }
    }
    const { data } = await supabase.from('services').select('id, cost_price').eq('business_id', businessId).in('kind', ['ceramica', 'paquete'])
    setCosts(Object.fromEntries((data ?? []).map((r) => [r.id, r.cost_price])))
    setPin('')
  }

  const quoteText = sel
    ? `Cotización ${businessName}\n${qty} × ${sel.name} a ${money(sel.price)} = ${money(total)}\n` +
      `Incluye pintura, esmaltes y horneado. Entrega: ${DELIVERY_TEXT_CUSTOMER}.\n` +
      `Anticipo para apartar (${Math.round(deposit * 100)}%): ${money(Math.round(total * deposit))}`
    : ''

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0 bg-background">
      <section className="md:w-[420px] md:shrink-0 border-r border-border p-4 flex flex-col gap-3 min-h-0">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="buscar-pieza" className="sr-only">Buscar por nombre o clave</label>
          <input id="buscar-pieza" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o clave"
            className="w-full h-12 rounded-xl border border-border bg-card pl-9 pr-3" />
        </div>
        <div className="text-xs text-muted-foreground">{list.length} de {pieces.length} piezas</div>
        <div className="flex-1 overflow-y-auto space-y-2 max-h-[40vh] md:max-h-none">
          {list.map((p) => (
            <button key={p.id} onClick={() => setSelId(p.id)}
              className={`w-full min-h-[60px] rounded-xl px-3 py-2 text-left flex justify-between items-center gap-2 ${sel?.id === p.id ? 'border-2 border-primary bg-card' : 'border border-border bg-secondary'}`}>
              <span className="min-w-0">
                <span className="block font-semibold text-sm">{p.name}</span>
                <span className="block text-xs text-muted-foreground">{p.piece_code ?? 'Paquete'}{p.size_label ? ` · ${p.size_label}` : ''}</span>
              </span>
              <span className="font-bold text-primary">{money(p.price)}</span>
            </button>
          ))}
          {pieces.length === 0 && <p className="text-sm text-muted-foreground">Aún no hay piezas. Carga el catálogo inicial (ver instrucciones del proyecto).</p>}
        </div>
      </section>

      {sel && (
        <main className="flex-1 p-4 md:p-6 space-y-4 overflow-y-auto">
          <div>
            <div className="text-sm text-muted-foreground">{sel.piece_code ?? 'Paquete'}</div>
            <h2 className="font-display text-3xl text-primary">{sel.name}</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-primary text-primary-foreground p-5">
              <div className="text-sm opacity-85">Precio al cliente (con IVA)</div>
              <div className="font-display text-5xl">{money(sel.price)}</div>
              <div className="text-sm opacity-85">Incluye pintura, esmaltes y horneado</div>
            </div>
            <div className="rounded-2xl bg-card border border-border p-5 text-sm space-y-1.5">
              <div className="flex justify-between"><span className="text-muted-foreground">Tamaño</span><span className="font-semibold">{sel.size_label ?? '—'}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Entrega al cliente</span><span className="font-semibold">{DELIVERY_TEXT_CUSTOMER}</span></div>
              {sel.min_qty && <div className="flex justify-between"><span className="text-muted-foreground">Mínimo</span><span className="font-semibold">{sel.min_qty} personas</span></div>}
            </div>
          </div>

          {costs ? (
            <div className="rounded-2xl bg-card border-2 border-barro p-5">
              <div className="flex justify-between items-center mb-3">
                <span className="font-bold text-barro flex items-center gap-2"><Unlock className="w-4 h-4" /> Solo dueña · costo y margen</span>
                <button onClick={() => setCosts(null)} className="text-sm underline">Ocultar</button>
              </div>
              {m ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div><div className="text-xs text-muted-foreground">Costo total</div><div className="text-lg font-semibold">{money(cost!)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Precio sin IVA</div><div className="text-lg font-semibold">{money(m.net)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Utilidad (sin IVA ni comisión MP)</div><div className="text-lg font-semibold">{money(m.profit)}</div></div>
                  <div><div className="text-xs text-muted-foreground">Margen real</div><div className="text-lg font-bold text-primary">{(m.margin * 100).toFixed(1)}%</div></div>
                </div>
              ) : <p className="text-sm text-muted-foreground">Esta pieza no tiene costo capturado.</p>}
              <p className="text-xs text-muted-foreground mt-3">Costos del cotizador vigente (esmalte 0.038 ml/cm², horno ${KILN_COST_PER_FIRING} por quema, mínimo $175). Comisión Mercado Pago 3.5%.</p>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); unlock() }} className="rounded-2xl bg-card border border-border p-4 flex flex-wrap items-end gap-2">
              <label className="text-sm font-medium flex-1 min-w-[180px]">
                <span className="flex items-center gap-1.5"><Lock className="w-4 h-4" /> {hasPin ? 'PIN de la dueña para ver costo y margen' : 'Crea tu PIN de dueña (4 o más dígitos)'}</span>
                <input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)}
                  className="w-full mt-1 h-12 rounded-xl border border-border bg-background px-3 tracking-widest" />
              </label>
              <Button type="submit" className="h-12">{hasPin ? 'Ver' : 'Guardar PIN'}</Button>
              {pinMsg && <p className="w-full text-sm text-barro">{pinMsg}</p>}
            </form>
          )}

          <div className="rounded-2xl bg-card border border-border p-5 space-y-3">
            <div className="font-semibold">Cotización para grupo o evento</div>
            <div className="flex items-center gap-3">
              <span className="flex-1 text-sm text-muted-foreground">Piezas</span>
              <button onClick={() => setQty((n) => Math.max(1, n - 1))} aria-label="Menos piezas" className="w-12 h-12 rounded-xl border border-border bg-background flex items-center justify-center"><Minus className="w-4 h-4" /></button>
              <span className="w-10 text-center text-xl font-bold">{qty}</span>
              <button onClick={() => setQty((n) => n + 1)} aria-label="Más piezas" className="w-12 h-12 rounded-xl border border-border bg-background flex items-center justify-center"><Plus className="w-4 h-4" /></button>
            </div>
            {sel.min_qty && qty < sel.min_qty && <p className="text-sm text-barro">El mínimo de este paquete es {sel.min_qty}.</p>}
            <div className="flex items-center gap-2 text-sm">
              <span className="flex-1 text-muted-foreground">Anticipo</span>
              {[0.3, 0.5, 1].map((d) => (
                <button key={d} onClick={() => setDeposit(d)} className={`h-11 px-4 rounded-full font-semibold ${deposit === d ? 'bg-primary text-primary-foreground' : 'border border-border'}`}>
                  {d === 1 ? 'Total' : `${d * 100}%`}
                </button>
              ))}
            </div>
            <div className="flex justify-between"><span>Total</span><span className="font-bold">{money(total)}</span></div>
            <div className="flex justify-between"><span>Anticipo para apartar</span><span className="font-bold text-barro">{money(Math.round(total * deposit))}</span></div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <a href={whatsappLink('', quoteText)} target="_blank" rel="noreferrer"
              className="flex-1 h-14 rounded-xl border border-primary text-primary font-semibold flex items-center justify-center gap-2">
              <MessageCircle className="w-4 h-4" /> Mandar cotización por WhatsApp
            </a>
            <Link href={`/pos?add=${sel.id}`} className="flex-1 h-14 rounded-xl bg-barro text-white font-bold flex items-center justify-center">Agregar a la cuenta</Link>
          </div>
        </main>
      )}
    </div>
  )
}
