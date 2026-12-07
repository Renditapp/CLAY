import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { POSTerminal } from './pos-terminal'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { History } from 'lucide-react'
import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth-user'
import { getBusinessForOwner } from '@/lib/business'

interface SearchParams {
  add?: string
}

export default async function POSPage(props: { searchParams: Promise<SearchParams> }) {
  const searchParams = await props.searchParams
  const supabase = await createClient()
  const user = await getAuthUser()

  const business = await getBusinessForOwner(user!.id)
  if (!business) redirect('/onboarding')

  const [{ data: services }, { data: employees }, { data: clients }, { data: tabs }, { data: shift }] = await Promise.all([
    supabase
      .from('services')
      .select('id, name, price, duration_min, category, kind, piece_code, size_label, min_qty, image_url, asks_milk')
      .eq('business_id', business.id)
      .eq('is_active', true)
      .order('category')
      .order('name'),
    supabase
      .from('employees')
      .select('id, name')
      .eq('business_id', business.id)
      .eq('is_active', true)
      .order('name'),
    supabase
      .from('clients')
      .select('id, name, phone')
      .eq('business_id', business.id)
      .order('name')
      .limit(500),
    supabase
      .from('open_tabs')
      .select('id, label, items, client_id, people')
      .eq('business_id', business.id)
      .order('created_at'),
    supabase
      .from('cash_shifts')
      .select('id, opened_by, opened_at')
      .eq('business_id', business.id)
      .eq('status', 'open')
      .maybeSingle(),
  ])

  const t = await getTranslations('pos')

  return (
    <>
      <Header
        title={t('title')}
        actions={
          <Link href="/pos/history" className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground border border-border rounded-lg px-3 py-1.5 hover:bg-card transition-colors">
            <History className="w-4 h-4" /> Historial de ventas
          </Link>
        }
      />
      <POSTerminal
        businessId={business.id}
        businessName={business.name}
        currency={business.currency}
        services={services ?? []}
        employees={employees ?? []}
        clients={clients ?? []}
        openTabs={tabs ?? []}
        shift={shift ?? null}
        initialAddId={searchParams.add}
        plantMilkExtra={Number(business.plant_milk_extra ?? 12)}
        pieceSettings={{ delivery_days: business.delivery_days ?? 15, delivery_days_max: business.delivery_days_max ?? 20, kiln_capacity: business.kiln_capacity ?? 40 }}
      />
    </>
  )
}
