/**
 * Arcilla 06 — café + pintura de cerámica en bizcocho.
 * Business rules shared by the POS, the piece board, the cotizador and the corte.
 */

export type ProductKind = 'barra' | 'ceramica' | 'paquete' | 'extra'

export const KIND_TABS: { kind: ProductKind; label: string }[] = [
  { kind: 'barra', label: 'Barra' },
  { kind: 'ceramica', label: 'Cerámica' },
  { kind: 'paquete', label: 'Paquetes' },
  { kind: 'extra', label: 'Extras' },
]

/** A ceramic piece or a package seat creates one folio per unit sold. */
export function makesFolio(kind: ProductKind | null | undefined): boolean {
  return kind === 'ceramica' || kind === 'paquete'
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

export const KILN_COST_PER_FIRING = 815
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

export const CASH_DENOMINATIONS = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1]
