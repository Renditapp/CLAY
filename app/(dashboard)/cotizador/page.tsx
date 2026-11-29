import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth-user'
import { getBusinessForOwner } from '@/lib/business'
import { Quoter } from './quoter'

export default async function CotizadorPage() {
  const supabase = await createClient()
  const user = await getAuthUser()
  const business = await getBusinessForOwner(user!.id)
  if (!business) redirect('/onboarding')

  const { data: pieces } = await supabase.from('services')
    .select('id, name, price, category, kind, piece_code, size_label, min_qty')
    .eq('business_id', business.id).eq('is_active', true)
    .in('kind', ['ceramica', 'paquete'])
    .order('name')

  return (
    <>
      <Header title="Cotizador de piezas" />
      <Quoter
        businessId={business.id}
        businessName={business.name}
        isOwner={business.owner_id === user!.id}
        hasPin={!!business.owner_pin_hash}
        pieces={pieces ?? []}
      />
    </>
  )
}
