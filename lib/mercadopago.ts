import { randomUUID } from 'crypto'

/**
 * Mercado Pago for the Arcilla 06 POS.
 *
 * Optional: with no MP_ACCESS_TOKEN the routes answer 501 and the POS falls back to
 * "charge on the terminal, then confirm here". Set in .env:
 *   MP_ACCESS_TOKEN       — Mercado Pago production access token (APP_USR-…)
 *   MP_POINT_TERMINAL_ID  — terminal id from GET /terminals/v1/list (the terminal in PDV mode)
 */
const API = 'https://api.mercadopago.com'

export function mpConfigured(): boolean {
  return !!process.env.MP_ACCESS_TOKEN
}

async function mpFetch(path: string, init: RequestInit = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  })
  const body = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, body }
}

/** Point order (Orders API): the terminal shows the amount and charges the card. */
export async function createPointOrder(amount: number, externalReference: string) {
  const terminalId = process.env.MP_POINT_TERMINAL_ID
  if (!terminalId) return { ok: false, status: 501, body: { error: 'Falta MP_POINT_TERMINAL_ID' } }
  return mpFetch('/v1/orders', {
    method: 'POST',
    headers: { 'X-Idempotency-Key': randomUUID() },
    body: JSON.stringify({
      type: 'point',
      external_reference: externalReference.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 64),
      expiration_time: 'PT15M',
      transactions: { payments: [{ amount: amount.toFixed(2) }] },
      config: { point: { terminal_id: terminalId, print_on_terminal: 'no_ticket' } },
    }),
  })
}

export async function getOrder(id: string) {
  return mpFetch(`/v1/orders/${encodeURIComponent(id)}`)
}

/** Payment link (Checkout Pro preference): opens a page with QR and card payment. */
export async function createPaymentLink(amount: number, title: string) {
  return mpFetch('/checkout/preferences', {
    method: 'POST',
    body: JSON.stringify({
      items: [{ title: title.slice(0, 120), quantity: 1, unit_price: Math.round(amount * 100) / 100, currency_id: 'MXN' }],
    }),
  })
}
