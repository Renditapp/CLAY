import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth-user'
import { getBusinessForOwner } from '@/lib/business'
import { CashShift } from './cash-shift'

export default async function CortePage() {
  const supabase = await createClient()
  const user = await getAuthUser()
  const business = await getBusinessForOwner(user!.id)
  if (!business) redirect('/onboarding')

  const { data: shift } = await supabase.from('cash_shifts')
    .select('id, opened_by, opened_at, opening_float')
    .eq('business_id', business.id).eq('status', 'open').maybeSingle()

  const [{ data: txs }, { data: movements }, { data: pieces }, { data: closed }] = await Promise.all([
    shift
      ? supabase.from('transactions').select('id, amount, payment_method, payments, tip, barra_amount, ceramica_amount, status')
          .eq('shift_id', shift.id).eq('status', 'completed')
      : Promise.resolve({ data: [] }),
    shift
      ? supabase.from('cash_movements').select('id, type, amount, reason, created_at').eq('shift_id', shift.id).order('created_at')
      : Promise.resolve({ data: [] }),
    shift
      ? supabase.from('pieces').select('id', { count: 'exact', head: false }).eq('business_id', business.id).gte('created_at', shift.opened_at)
      : Promise.resolve({ data: [] }),
    supabase.from('cash_shifts')
      .select('id, opened_by, opened_at, closed_at, closed_by, opening_float, expected_cash, counted_cash, difference, notes')
      .eq('business_id', business.id).eq('status', 'closed').order('closed_at', { ascending: false }).limit(10),
  ])

  return (
    <>
      <Header title="Corte de caja" />
      <CashShift
        businessId={business.id}
        businessName={business.name}
        shift={shift ?? null}
        transactions={txs ?? []}
        movements={movements ?? []}
        piecesCount={pieces?.length ?? 0}
        closedShifts={closed ?? []}
      />
    </>
  )
}
