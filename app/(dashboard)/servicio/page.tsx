import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth-user'
import { getBusinessForOwner } from '@/lib/business'
import { ServiceNotes } from './service-notes'

export default async function ServicioPage() {
  const supabase = await createClient()
  const user = await getAuthUser()
  const business = await getBusinessForOwner(user!.id)
  if (!business) redirect('/onboarding')

  const { data: notes } = await supabase.from('service_notes')
    .select('id, kind, body, status, resolution, resolved_at, created_by, created_at, receipt, customer_name, customer_phone, piece_id, pieces(folio, piece_name), piece_photos(id, storage_path)')
    .eq('business_id', business.id)
    .order('created_at', { ascending: false })
    .limit(200)

  return (
    <>
      <Header title="Servicio al cliente" />
      <ServiceNotes businessId={business.id} notes={(notes ?? []) as unknown as Parameters<typeof ServiceNotes>[0]['notes']} />
    </>
  )
}
