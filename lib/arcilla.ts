/**
 * Arcilla 06 — café + pintura de cerámica en bizcocho.
 * Business rules shared by the POS, the piece board, the cotizador and the corte.
 */

export type ProductKind = 'barra' | 'ceramica' | 'paquete' | 'miniclay' | 'extra'

export const KIND_TABS: { kind: ProductKind; label: string }[] = [
  { kind: 'barra', label: 'Barra' },
  { kind: 'ceramica', label: 'Cerámica' },
  { kind: 'paquete', label: 'Paquetes' },
  { kind: 'miniclay', label: 'Mini Clay' },
  { kind: 'extra', label: 'Extras' },
]

/** A ceramic piece or a package seat creates one folio per unit sold. Mini Clay never does. */
export function makesFolio(kind: ProductKind | null | undefined): boolean {
  return kind === 'ceramica' || kind === 'paquete'
}

/**
 * MINI CLAY (niños de 3 a 8 años): bizcocho pintado con acrílico, NO se hornea y se entrega el mismo día.
 * No crea folio, ni orden de quema, ni aviso de "pieza lista".
 */
export function isNoKiln(kind: ProductKind | null | undefined): boolean {
  return kind === 'miniclay'
}
export const MINI_CLAY_BADGE = 'NO HORNEAR · se entrega hoy'
export const MINI_CLAY_LEGEND = 'Pieza MINI CLAY decorativa (acrílico): no apta para horno, microondas, lavavajillas ni alimentos. Se limpia con trapo seco.'

/** Lo que barra prepara para cada paquete Mini Clay (va en la comanda). Se lee de la categoría del producto. */
export function miniClayBar(category: string | null | undefined): string {
  const c = (category ?? '').toLowerCase()
  if (c.includes('merienda')) return 'Chocolate frío o caliente (preguntar) + galleta'
  if (c.includes('hermanos')) return '2 jugos'
  if (c.includes('cumple')) return 'Chocolate frío + galleta + jugo + palomitas (por niño)'
  return '1 jugo'
}

/** Piezas físicas por unidad vendida (Hermanos = 2 piezas iguales). */
export function miniClayPieces(category: string | null | undefined): number {
  return (category ?? '').toLowerCase().includes('hermanos') ? 2 : 1
}

export type PayMethod = 'cash' | 'mp_point' | 'mp_qr' | 'transfer'

export const PAY_METHODS: { method: PayMethod; label: string; hint: string }[] = [
  { method: 'cash', label: 'Efectivo', hint: 'Calcula el cambio' },
  { method: 'mp_point', label: 'Tarjeta', hint: 'Mercado Pago Point' },
  { method: 'mp_qr', label: 'QR o link', hint: 'Mercado Pago' },
  { method: 'transfer', label: 'Transferencia', hint: 'SPEI' },
]

export function payLabel(m: string): string {
  return PAY_METHODS.find((p) => p.method === m)?.label
    ?? ({ card: 'Tarjeta', online: 'En línea', mixed: 'Mixto' } as Record<string, string>)[m]
    ?? m
}

export interface Payment {
  method: PayMethod
  amount: number
  reference?: string
}

export const TIP_OPTIONS = [0, 0.1, 0.15, 0.2]

/** Days: internal delivery 15, what the customer is told 15 to 20, hold 30 after ready. */
export const DELIVERY_DAYS_INTERNAL = 15
export const DELIVERY_TEXT_CUSTOMER = '15 a 20 días'
export const HOLD_DAYS = 30
/** Painting closer than this to a celebration means the piece may not arrive in time. */
export const CELEBRATION_LIMIT_DAYS = 15

/** Costo de una quema en el horno de casa (hornada del cotizador 12-04 con desgaste). */
export const KILN_COST_PER_FIRING = 500
export const KILN_PLACE = 'Casa'
export const IVA = 0.16
/** Mercado Pago fee used by the cotizador to compute real margin (3.5% of the price). */
export const MP_FEE = 0.035

/** Real margin the cotizador uses: profit after IVA and MP fee, over the price without IVA. */
export function realMargin(price: number, cost: number) {
  const net = price / (1 + IVA)
  const profit = net - price * MP_FEE - cost
  return { net, profit, margin: net > 0 ? profit / net : 0 }
}

export const PIECE_STATES = [
  { status: 'pintada', label: 'Pintada' },
  { status: 'en_horno', label: 'En horno' },
  { status: 'lista', label: 'Lista' },
  { status: 'entregada', label: 'Entregada' },
] as const

export type PieceStatus = (typeof PIECE_STATES)[number]['status']

export function addDays(dateIso: string, days: number): string {
  const d = new Date(dateIso + 'T12:00:00')
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function todayIso(): string {
  const d = new Date()
  const off = d.getTimezoneOffset()
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10)
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((new Date(toIso + 'T12:00:00').getTime() - new Date(fromIso + 'T12:00:00').getTime()) / 86400000)
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return ''
  return new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
}

/** wa.me link with a prefilled message; the number is normalised to Mexico (52) when it has 10 digits. */
export function whatsappLink(phone: string | null | undefined, text: string): string {
  const digits = (phone ?? '').replace(/\D/g, '')
  const num = digits.length === 10 ? '52' + digits : digits
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`
}

export interface PieceSettings { delivery_days: number; delivery_days_max: number; kiln_capacity: number }
export const DEFAULT_PIECE_SETTINGS: PieceSettings = { delivery_days: 15, delivery_days_max: 20, kiln_capacity: 40 }

/** Fecha interna de entrega y el rango que se le dice al cliente. */
export function deliveryInfo(paintedIso: string, s: PieceSettings = DEFAULT_PIECE_SETTINGS) {
  const from = addDays(paintedIso, s.delivery_days)
  const to = addDays(paintedIso, Math.max(s.delivery_days, s.delivery_days_max))
  return { internal: from, customerFrom: from, customerTo: to, text: `${fmtDate(from)} al ${fmtDate(to)}` }
}

/** ORD-0042: número de orden de quema que va en la tarjeta. */
export function fmtOrder(n: number | null | undefined): string {
  return n ? `ORD-${String(n).padStart(4, '0')}` : 'ORD pendiente'
}

/** En qué quema de la cola va una pieza, contando desde la próxima (1 = la próxima quema). */
export function estimatedFiring(queuePosition: number, capacity: number): number {
  return Math.max(1, Math.ceil(queuePosition / Math.max(1, capacity)))
}

export function firingLabel(n: number): string {
  return n === 1 ? 'la próxima quema' : `la quema ${n} de la cola`
}

export const CASH_DENOMINATIONS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1]
