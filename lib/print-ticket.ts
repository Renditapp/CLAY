/**
 * Comanda de barra y ticket del cliente para la impresora térmica (58 u 80 mm).
 * Se imprime desde un iframe oculto para no sacar el resto de la pantalla.
 */
export type Milk = 'entera' | 'deslactosada' | 'vegetal'

export const MILK_OPTIONS: { milk: Milk; label: string }[] = [
  { milk: 'entera', label: 'Entera' },
  { milk: 'deslactosada', label: 'Deslactosada' },
  { milk: 'vegetal', label: 'Vegetal' },
]

export const milkLabel = (m: Milk | null | undefined) => (m ? `Leche ${MILK_OPTIONS.find((o) => o.milk === m)?.label.toLowerCase() ?? m}` : '')

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

function printHtml(body: string, title: string) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    @page { size: 58mm auto; margin: 2mm; }
    body { font-family: Inter, Arial, sans-serif; margin: 0; color: #000; width: 54mm; font-size: 10pt; }
    h1 { font-size: 14pt; margin: 0 0 1mm; }
    .big { font-size: 13pt; font-weight: 700; margin-top: 2mm; }
    .mod { font-size: 11pt; padding-left: 4mm; }
    .row { display: flex; justify-content: space-between; gap: 2mm; }
    hr { border: 0; border-top: 1px dashed #000; margin: 2mm 0; }
    p { margin: .6mm 0; }
  </style></head><body>${body}</body></html>`
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  if (!doc) { frame.remove(); return }
  doc.open(); doc.write(html); doc.close()
  setTimeout(() => {
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
    setTimeout(() => frame.remove(), 1000)
  }, 150)
}

export interface ComandaLine { name: string; qty: number; milk?: Milk | null; note?: string | null }

/** Comanda para barra: solo bebidas y alimentos, sin precios, con la leche bien visible. */
export function printComanda(lines: ComandaLine[], who: string, now = new Date()) {
  const time = now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
  printHtml(`<h1>COMANDA BARRA</h1><p>${esc(time)} · ${esc(who || 'Sin nombre')}</p><hr>` +
    lines.map((l) => `<div class="big">${l.qty} × ${esc(l.name)}</div>${l.milk ? `<div class="mod">→ ${esc(milkLabel(l.milk).toUpperCase())}</div>` : ''}${l.note ? `<div class="mod">→ ${esc(l.note.toUpperCase())}</div>` : ''}`).join(''),
  'Comanda')
}

export interface TicketData {
  business: string; receipt: string; at: Date; customer?: string
  lines: { name: string; qty: number; price: number; milk?: Milk | null }[]
  discount?: number; tip?: number; total: number; payments: string
  pieces?: { folio: string; name: string; delivery: string }[]
  /** Leyenda de Mini Clay (pieza con acrílico, no va al horno, se entrega hoy). */
  miniClayLegend?: string | null
  money: (n: number) => string
}

/** Ticket del cliente para caja. */
export function printCustomerTicket(t: TicketData) {
  const when = t.at.toLocaleString('es-MX', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  printHtml(`<h1>${esc(t.business)}</h1><p>Ticket ${esc(t.receipt)} · ${esc(when)}</p>${t.customer ? `<p>${esc(t.customer)}</p>` : ''}<hr>` +
    t.lines.map((l) => `<div class="row"><span>${l.qty} ${esc(l.name)}${l.milk ? ` (${esc(milkLabel(l.milk).replace('Leche ', ''))})` : ''}</span><span>${esc(t.money(l.price * l.qty))}</span></div>`).join('') +
    '<hr>' +
    (t.discount ? `<div class="row"><span>Descuento</span><span>− ${esc(t.money(t.discount))}</span></div>` : '') +
    (t.tip ? `<div class="row"><span>Propina</span><span>${esc(t.money(t.tip))}</span></div>` : '') +
    `<div class="row big"><span>Total</span><span>${esc(t.money(t.total))}</span></div><p>Pago: ${esc(t.payments)}</p>` +
    (t.pieces?.length ? '<hr><p><b>Tus piezas</b></p>' + t.pieces.map((p) => `<p>${esc(p.folio)} · ${esc(p.name)}<br>Lista del ${esc(p.delivery)}</p>`).join('') + '<p>Te avisamos por WhatsApp.</p>' : '') +
    (t.miniClayLegend ? `<hr><p><b>MINI CLAY · te la llevas hoy</b></p><p>${esc(t.miniClayLegend)}</p>` : '') +
    '<hr><p>¡Gracias por pintar con nosotros!</p>', `Ticket ${t.receipt}`)
}
