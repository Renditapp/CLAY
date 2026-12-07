import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth-user'
import { getBusinessForOwner } from '@/lib/business'
import { PiecesBoard } from './pieces-board'

export default async function PiezasPage() {
  const supabase = await createClient()
  const user = await getAuthUser()
  const business = await getBusinessForOwner(user!.id)
  if (!business) redirect('/onboarding')

  const [{ data: open }, { data: delivered }, { data: firings }] = await Promise.all([
    supabase.from('pieces')
      .select('id, folio, piece_name, customer_name, customer_phone, status, painted_at, due_internal, celebration_date, ready_at, hold_until, notified_at, balance_due, firing_id, client_id, transaction_id, firing_order, piece_photos(count)')
      .eq('business_id', business.id).neq('status', 'entregada')
      .order('firing_order').limit(500),
    supabase.from('pieces')
      .select('id, folio, piece_name, customer_name, customer_phone, status, painted_at, due_internal, celebration_date, ready_at, hold_until, notified_at, balance_due, firing_id, client_id, transaction_id, firing_order, piece_photos(count)')
      .eq('business_id', business.id).eq('status', 'entregada')
      .order('delivered_at', { ascending: false }).limit(30),
    supabase.from('firings').select('id, fired_on, place, cost')
      .eq('business_id', business.id).order('fired_on', { ascending: false }).limit(10),
  ])

  return (
    <>
      <Header title="Piezas y folios" />
      <PiecesBoard
        businessId={business.id}
        businessName={business.name}
        pieces={[...(open ?? []), ...(delivered ?? [])]}
        firings={firings ?? []}
        settings={{ delivery_days: business.delivery_days ?? 15, delivery_days_max: business.delivery_days_max ?? 20, kiln_capacity: business.kiln_capacity ?? 40 }}
      />
    </>
  )
}
