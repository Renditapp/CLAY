import { NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth-user'
import { createPointOrder, getOrder, mpConfigured } from '@/lib/mercadopago'

// POST { amount } → sends the amount to the Point terminal. GET ?id= → order status.
export async function POST(req: Request) {
  if (!(await getAuthUser())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!mpConfigured()) return NextResponse.json({ error: 'Mercado Pago no está conectado' }, { status: 501 })
  const { amount } = await req.json().catch(() => ({ amount: 0 }))
  if (!(Number(amount) > 0)) return NextResponse.json({ error: 'Monto inválido' }, { status: 400 })
  const r = await createPointOrder(Number(amount), `ARC-${Date.now()}`)
  if (r.status === 501) return NextResponse.json(r.body, { status: 501 })
  if (!r.ok) {
    const msg = r.body?.errors?.[0]?.message ?? r.body?.message ?? 'Mercado Pago rechazó la orden'
    return NextResponse.json({ error: msg }, { status: 502 })
  }
  return NextResponse.json({ id: r.body.id, status: r.body.status })
}

export async function GET(req: Request) {
  if (!(await getAuthUser())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!mpConfigured()) return NextResponse.json({ error: 'Mercado Pago no está conectado' }, { status: 501 })
  const id = new URL(req.url).searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'Falta id' }, { status: 400 })
  const r = await getOrder(id)
  if (!r.ok) return NextResponse.json({ error: 'No se pudo leer la orden' }, { status: 502 })
  return NextResponse.json({ id, status: r.body.status, status_detail: r.body.status_detail })
}
