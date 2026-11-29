import { NextResponse } from 'next/server'
import { getAuthUser } from '@/lib/auth-user'
import { createPaymentLink, mpConfigured } from '@/lib/mercadopago'

// POST { amount, title } → Mercado Pago payment link (page with QR and card payment)
export async function POST(req: Request) {
  if (!(await getAuthUser())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!mpConfigured()) return NextResponse.json({ error: 'Mercado Pago no está conectado' }, { status: 501 })
  const { amount, title } = await req.json().catch(() => ({}))
  if (!(Number(amount) > 0)) return NextResponse.json({ error: 'Monto inválido' }, { status: 400 })
  const r = await createPaymentLink(Number(amount), String(title ?? 'Consumo'))
  if (!r.ok) return NextResponse.json({ error: 'No se pudo crear el link' }, { status: 502 })
  return NextResponse.json({ url: r.body.init_point, id: r.body.id })
}
