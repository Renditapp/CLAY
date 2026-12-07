import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth-user'
import { getBusinessForOwner } from '@/lib/business'
import { StaffClock } from './staff-clock'
import { DEFAULT_TZ, type Schedule } from '@/lib/attendance'

export default async function PersonalPage() {
  const supabase = await createClient()
  const user = await getAuthUser()
  const business = await getBusinessForOwner(user!.id)
  if (!business) redirect('/onboarding')

  const [{ data: hasPin }, { data: employees }] = await Promise.all([
    supabase.rpc('has_owner_pin', { p_business_id: business.id }),
    supabase.from('employees').select('id, name, schedule, is_active').eq('business_id', business.id).order('name'),
  ])
  const tz = business.timezone && business.timezone !== 'UTC' ? business.timezone : DEFAULT_TZ

  return (
    <>
      <Header title="Personal · checador" />
      <StaffClock
        businessId={business.id}
        businessName={business.name}
        tz={tz}
        isOwner={business.owner_id === user!.id}
        hasOwnerPin={!!hasPin}
        toleranceMin={business.late_tolerance_min ?? 10}
        employees={(employees ?? []).map((e) => ({ ...e, schedule: (e.schedule ?? {}) as Schedule }))}
      />
    </>
  )
}
