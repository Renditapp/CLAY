'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Database, Json } from '@/lib/supabase/database.types'

type PieceInsert = Database['public']['Tables']['pieces']['Insert']
import { formatCurrency } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Plus, Minus, Trash2, CheckCircle2, Printer, Coffee, WifiOff, RefreshCw, CloudOff, Search, X, AlertTriangle, MessageCircle, MessageSquareWarning,
} from 'lucide-react'
import { PhotoCapture } from '@/components/arcilla/photo-capture'
import { ServiceNoteForm } from '@/components/arcilla/service-note-form'
import { uploadPhoto, getTakenBy, pieceLabelLines } from '@/lib/photos'
import { printPieceCards } from '@/lib/print-card'
import { MILK_OPTIONS, milkLabel, printComanda, printCustomerTicket, type Milk } from '@/lib/print-ticket'
import {
  cacheData, getCachedData, queueTransaction, getPendingTransactions, markTransactionSynced, getPendingCount,
  type CachedService, type CachedEmployee, type CachedClient,
} from '@/lib/offline-db'
import {
  KIND_TABS, PAY_METHODS, TIP_OPTIONS, DELIVERY_TEXT_CUSTOMER, CELEBRATION_LIMIT_DAYS,
  makesFolio, isNoKiln, miniClayBar, miniClayPieces, MINI_CLAY_BADGE, MINI_CLAY_LEGEND, payLabel, daysBetween, todayIso, whatsappLink,
  deliveryInfo, estimatedFiring, firingLabel, DEFAULT_PIECE_SETTINGS, type PieceSettings,
  type ProductKind, type PayMethod, type Payment,
} from '@/lib/arcilla'

interface Service {
  id: string; name: string; price: number; duration_min: number; category: string | null
  kind?: string | null; piece_code?: string | null; size_label?: string | null; min_qty?: number | null
  image_url?: string | null; asks_milk?: boolean | null
}
interface Employee { id: string; name: string }
interface Client { id: string; name: string; phone: string | null }
interface CartItem { key: string; service: Service; qty: number; milk?: Milk | null; sent?: number }
const itemKey = (serviceId: string, milk?: Milk | null) => `${serviceId}:${milk ?? ''}`
interface OpenTab { id: string; label: string; items: unknown; client_id: string | null; people?: number | null }
interface Shift { id: string; opened_by: string; opened_at: string }

interface POSTerminalProps {
  businessId: string
  businessName: string
  currency: string
  services: Service[]
  employees: Employee[]
  clients: Client[]
  openTabs: OpenTab[]
  shift: Shift | null
  initialAddId?: string
  pieceSettings?: PieceSettings
  /** Cargo por leche vegetal ($12). */
  plantMilkExtra?: number
}

interface SoldPiece {
  id: string; folio: string; name: string; order: number | null; painted: string; queuePos: number
}

const kindOf = (s: Service): ProductKind => (s.kind ?? 'barra') as ProductKind
/** Mini Clay birthdays are sold from the Paquetes tab, but stay Mini Clay (no kiln, no folio). */
const tabOf = (s: Service): ProductKind =>
  kindOf(s) === 'miniclay' && (s.category ?? '').toLowerCase().includes('cumple') ? 'paquete' : kindOf(s)

export function POSTerminal({
  businessId, businessName, currency, services: initialServices, employees: initialEmployees,
  clients: initialClients, openTabs: initialTabs, shift, initialAddId,
  pieceSettings = DEFAULT_PIECE_SETTINGS, plantMilkExtra = 12,
}: POSTerminalProps) {
  const supabase = createClient()
  const router = useRouter()
  const money = (n: number) => formatCurrency(n, currency)

  // ─── Catalog and ticket ───────────────────────────────────────────────────
  const [activeServices, setActiveServices] = useState<Service[]>(initialServices)
  const [activeEmployees, setActiveEmployees] = useState<Employee[]>(initialEmployees)
  const [activeClients, setActiveClients] = useState<Client[]>(initialClients)
  const [kindTab, setKindTab] = useState<ProductKind>('barra')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [selectedEmployee, setSelectedEmployee] = useState('')
  const [selectedClient, setSelectedClient] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [celebration, setCelebration] = useState('')
  const [discount, setDiscount] = useState(0)
  const [mobilePane, setMobilePane] = useState<'catalog' | 'ticket'>('catalog')

  // ─── Open tabs (cuentas abiertas) ────────────────────────────────────────
  const [tabs, setTabs] = useState<OpenTab[]>(initialTabs)
  const [activeTabId, setActiveTabId] = useState<string | null>(null)
  const [newTabLabel, setNewTabLabel] = useState('')
  const [showNewTab, setShowNewTab] = useState(false)
  const skipSave = useRef(false)

  // ─── Payment ──────────────────────────────────────────────────────────────
  const [paying, setPaying] = useState(false)
  const [tipIdx, setTipIdx] = useState(0)
  const [payments, setPayments] = useState<Payment[]>([])
  const [method, setMethod] = useState<PayMethod>('cash')
  const [amountInput, setAmountInput] = useState('')
  const [cashReceived, setCashReceived] = useState('')
  const [reference, setReference] = useState('')
  const [mpOrder, setMpOrder] = useState<{ id: string; status: string } | null>(null)
  const [mpLink, setMpLink] = useState('')
  const [mpMessage, setMpMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // ─── Result ───────────────────────────────────────────────────────────────
  const [success, setSuccess] = useState<null | {
    receipt: string; total: number; change: number; folios: SoldPiece[]; offline: boolean; phone: string
    transactionId: string | null; clientId: string | null; customerName: string
    lines: { name: string; qty: number; price: number; milk?: Milk | null }[]; discount: number; tip: number; payLabel: string; at: string
    /** Mini Clay: piezas que se llevan hoy (no van al horno). */
    mini: { name: string; pieces: number }[]
  }>(null)
  const [photoCounts, setPhotoCounts] = useState<Record<string, number>>({})
  const [photoBusy, setPhotoBusy] = useState<string | null>(null)
  const [photoMsg, setPhotoMsg] = useState('')
  const [showServiceNote, setShowServiceNote] = useState(false)
  const [serviceSaved, setServiceSaved] = useState(false)

  // ─── Offline ──────────────────────────────────────────────────────────────
  const [isOnline, setIsOnline] = useState(true)
  const [pendingCount, setPendingCount] = useState(0)
  const [syncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState('')

  useEffect(() => {
    if (initialServices.length) cacheData<CachedService>('services_cache', initialServices as CachedService[]).catch(() => {})
    if (initialEmployees.length) cacheData<CachedEmployee>('employees_cache', initialEmployees).catch(() => {})
    if (initialClients.length) cacheData<CachedClient>('clients_cache', initialClients).catch(() => {})
  }, [initialServices, initialEmployees, initialClients])

  useEffect(() => { getPendingCount().then(setPendingCount).catch(() => {}) }, [])

  useEffect(() => {
    const on = () => setIsOnline(true)
    const off = () => setIsOnline(false)
    setIsOnline(navigator.onLine)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  useEffect(() => {
    if (!isOnline && activeServices.length === 0) {
      getCachedData<Service>('services_cache').then((s) => { if (s.length) setActiveServices(s) }).catch(() => {})
      getCachedData<Employee>('employees_cache').then((e) => { if (e.length) setActiveEmployees(e) }).catch(() => {})
      getCachedData<Client>('clients_cache').then((c) => { if (c.length) setActiveClients(c) }).catch(() => {})
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline])

  // Prefill from the cotizador (?add=<serviceId>)
  useEffect(() => {
    if (!initialAddId) return
    const svc = initialServices.find((s) => s.id === initialAddId)
    if (svc) { setCart([{ key: itemKey(svc.id), service: svc, qty: 1 }]); setKindTab(kindOf(svc)) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const syncQueue = useCallback(async () => {
    setSyncing(true)
    setSyncError('')
    try {
      const pending = await getPendingTransactions()
      for (const tx of pending) {
        const { data, error } = await supabase.from('transactions').insert({
          business_id: tx.business_id,
          client_id: tx.client_id,
          employee_id: tx.employee_id,
          amount: tx.amount,
          payment_method: tx.payment_method,
          status: 'completed',
          items: tx.items,
          ...(tx.extra ?? {}),
        }).select('id').single()
        if (error) continue
        if (tx.pieces?.length) {
          const { error: pErr } = await supabase.from('pieces').insert(tx.pieces.map((p) => ({ ...p, transaction_id: data.id }) as PieceInsert))
          if (pErr) console.error('[POS] offline pieces sync failed', pErr)
        }
        await markTransactionSynced(tx.id)
      }
      setPendingCount(await getPendingCount())
    } catch {
      setSyncError('No se pudo sincronizar. Se reintenta solo.')
    } finally {
      setSyncing(false)
    }
  }, [supabase])

  useEffect(() => { if (isOnline && pendingCount > 0) syncQueue() }, [isOnline, pendingCount, syncQueue])

  // ─── Cart helpers ─────────────────────────────────────────────────────────
  /** Price of one unit, with the plant-milk charge when it applies. */
  const unitPrice = (i: { service: Service; milk?: Milk | null }) => i.service.price + (i.milk === 'vegetal' ? plantMilkExtra : 0)
  const [milkFor, setMilkFor] = useState<Service | null>(null)

  const addToCart = (service: Service, milk?: Milk | null) => {
    if (service.asks_milk && milk === undefined) { setMilkFor(service); return }
    const key = itemKey(service.id, milk)
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key)
      if (existing) return prev.map((i) => i.key === key ? { ...i, qty: i.qty + 1 } : i)
      const startQty = (kindOf(service) === 'paquete' || kindOf(service) === 'miniclay') && service.min_qty ? service.min_qty : 1
      return [...prev, { key, service, qty: startQty, milk: milk ?? null, sent: 0 }]
    })
  }
  const updateQty = (key: string, delta: number) =>
    setCart((prev) => prev.map((i) => i.key === key ? { ...i, qty: i.qty + delta, sent: Math.min(i.sent ?? 0, i.qty + delta) } : i).filter((i) => i.qty > 0))

  /** Bar items (and the drinks of Mini Clay packages) not yet sent to the bar printer. */
  const goesToBar = (s: Service) => kindOf(s) === 'barra' || kindOf(s) === 'miniclay'
  const pendingComanda = cart.filter((i) => goesToBar(i.service) && (i.sent ?? 0) < i.qty)
  function sendComanda() {
    if (pendingComanda.length === 0) return
    const who = tabs.find((t) => t.id === activeTabId)?.label
      ?? activeClients.find((c) => c.id === selectedClient)?.name ?? customerName.trim()
    printComanda(pendingComanda.map((i) => ({
      name: i.service.name, qty: i.qty - (i.sent ?? 0), milk: i.milk,
      note: kindOf(i.service) === 'miniclay' ? miniClayBar(i.service.category) : null,
    })), who)
    setCart((prev) => prev.map((i) => goesToBar(i.service) ? { ...i, sent: i.qty } : i))
  }

  const barraTotal = cart.filter((i) => kindOf(i.service) === 'barra').reduce((s, i) => s + unitPrice(i) * i.qty, 0)
  const ceramicaTotal = cart.filter((i) => kindOf(i.service) !== 'barra').reduce((s, i) => s + unitPrice(i) * i.qty, 0)
  const subtotal = barraTotal + ceramicaTotal
  const afterDiscount = Math.max(0, subtotal - discount)
  const tip = Math.round(afterDiscount * TIP_OPTIONS[tipIdx])
  const total = afterDiscount + tip
  const paid = payments.reduce((s, p) => s + p.amount, 0)
  const remaining = Math.max(0, Math.round((total - paid) * 100) / 100)
  const folioCount = cart.filter((i) => makesFolio(kindOf(i.service))).reduce((s, i) => s + i.qty, 0)
  const lowPackages = cart.filter((i) => (kindOf(i.service) === 'paquete' || kindOf(i.service) === 'miniclay') && i.service.min_qty && i.qty < i.service.min_qty)
  const celebrationDays = celebration ? daysBetween(todayIso(), celebration) : null
  const lateForCelebration = celebrationDays !== null && celebrationDays < CELEBRATION_LIMIT_DAYS

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return activeServices.filter((s) =>
      q ? (s.name.toLowerCase().includes(q) || (s.piece_code ?? '').toLowerCase().includes(q)) : tabOf(s) === kindTab)
  }, [activeServices, kindTab, search])
  const groups = useMemo(() => {
    const map = new Map<string, Service[]>()
    for (const s of visible) {
      const k = s.category ?? 'Otros'
      map.set(k, [...(map.get(k) ?? []), s])
    }
    return Array.from(map.entries())
  }, [visible])

  // ─── Open tabs: load, autosave, create, close ─────────────────────────────
  const serializeCart = (c: CartItem[]) => c.map((i) => ({ service_id: i.service.id, qty: i.qty, milk: i.milk ?? null, sent: i.sent ?? 0 }))
  const loadTab = (tab: OpenTab | null) => {
    skipSave.current = true
    setActiveTabId(tab?.id ?? null)
    const items = Array.isArray(tab?.items) ? (tab!.items as { service_id: string; qty: number; milk?: Milk | null; sent?: number }[]) : []
    setCart(items.flatMap((it) => {
      const svc = activeServices.find((s) => s.id === it.service_id)
      return svc ? [{ key: itemKey(svc.id, it.milk), service: svc, qty: it.qty, milk: it.milk ?? null, sent: it.sent ?? 0 }] : []
    }))
    setSelectedClient(tab?.client_id ?? '')
  }

  useEffect(() => {
    if (skipSave.current) { skipSave.current = false; return }
    if (!activeTabId || !isOnline) return
    const items = serializeCart(cart)
    setTabs((prev) => prev.map((t) => t.id === activeTabId ? { ...t, items, client_id: selectedClient || null } : t))
    const h = setTimeout(() => {
      supabase.from('open_tabs')
        .update({ items, client_id: selectedClient || null, updated_at: new Date().toISOString() })
        .eq('id', activeTabId)
        .then(({ error: e }) => { if (e) console.error('[POS] tab save failed', e) })
    }, 500)
    return () => clearTimeout(h)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, selectedClient])

  async function createTab() {
    const label = newTabLabel.trim()
    if (!label) return
    const { data, error: e } = await supabase.from('open_tabs')
      .insert({ business_id: businessId, label, items: serializeCart(cart), client_id: selectedClient || null })
      .select('id, label, items, client_id, people').single()
    if (e || !data) { setError('No se pudo abrir la cuenta. Revisa la conexión.'); return }
    setTabs((prev) => [...prev, data])
    skipSave.current = true
    setActiveTabId(data.id)
    setNewTabLabel('')
    setShowNewTab(false)
  }

  // ─── Payments ─────────────────────────────────────────────────────────────
  function startPaying() {
    setError('')
    setPayments([])
    setMethod('cash')
    setAmountInput('')
    setCashReceived('')
    setReference('')
    setMpOrder(null); setMpLink(''); setMpMessage('')
    setPaying(true)
  }

  const amountNow = amountInput ? Math.min(Number(amountInput), remaining) : remaining
  const cashChange = method === 'cash' && cashReceived ? Math.max(0, Number(cashReceived) - amountNow) : 0
  const [changeGiven, setChangeGiven] = useState(0)

  function addPayment(ref?: string) {
    if (amountNow <= 0) return
    if (method === 'cash' && cashReceived && Number(cashReceived) < amountNow) {
      setError('El efectivo recibido es menor al monto.')
      return
    }
    setError('')
    setPayments((prev) => [...prev, { method, amount: amountNow, reference: ref || reference || undefined }])
    if (method === 'cash') setChangeGiven((c) => c + cashChange)
    setAmountInput(''); setCashReceived(''); setReference('')
    setMpOrder(null); setMpLink(''); setMpMessage('')
  }

  // Mercado Pago Point: send the amount to the terminal and wait for approval
  async function sendToPoint() {
    setMpMessage('Enviando a la terminal…')
    const res = await fetch('/api/mercadopago/point', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amountNow, reference: `${businessName}`.slice(0, 20) }),
    })
    const body = await res.json().catch(() => ({}))
    if (res.status === 501) {
      setMpMessage('La terminal no está conectada a la app. Cobra en la terminal Point y, cuando salga aprobado, toca "Pago aprobado".')
      return
    }
    if (!res.ok) { setMpMessage(body.error ?? 'Mercado Pago rechazó la orden.'); return }
    setMpOrder({ id: body.id, status: body.status })
    setMpMessage('Esperando el pago en la terminal…')
  }

  useEffect(() => {
    if (!mpOrder || ['processed', 'failed', 'expired', 'canceled', 'refunded'].includes(mpOrder.status)) return
    const h = setInterval(async () => {
      const res = await fetch(`/api/mercadopago/point?id=${encodeURIComponent(mpOrder.id)}`)
      const body = await res.json().catch(() => ({}))
      if (!res.ok) return
      setMpOrder({ id: mpOrder.id, status: body.status })
      if (body.status === 'processed') { setMpMessage('Aprobado'); addPayment(mpOrder.id) }
      else if (['failed', 'expired', 'canceled'].includes(body.status)) setMpMessage('El pago no se completó. Intenta de nuevo.')
    }, 3000)
    return () => clearInterval(h)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mpOrder])

  async function createPayLink() {
    setMpMessage('Creando link de pago…')
    const res = await fetch('/api/mercadopago/link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amountNow, title: `${businessName} · consumo` }),
    })
    const body = await res.json().catch(() => ({}))
    if (res.status === 501) {
      setMpMessage('Los links no están conectados a la app. Muestra tu QR de Mercado Pago y, cuando el cliente pague, toca "Ya pagó".')
      return
    }
    if (!res.ok) { setMpMessage(body.error ?? 'No se pudo crear el link.'); return }
    setMpLink(body.url)
    setMpMessage('Link listo. Ábrelo para mostrar el QR o mándalo por WhatsApp.')
  }

  // ─── Checkout ─────────────────────────────────────────────────────────────
  async function finish() {
    if (cart.length === 0 || remaining > 0) return
    if (!shift) { setError('Primero abre el turno en Corte de caja.'); return }
    if (folioCount > 0 && !selectedClient && !customerName.trim()) {
      setError('Escribe el nombre del cliente para los folios de las piezas.')
      return
    }
    setLoading(true)
    setError('')
    const items = cart.map((i) => ({
      service_id: i.service.id, name: i.service.name + (i.milk ? ` · ${milkLabel(i.milk).toLowerCase()}` : ''),
      price: unitPrice(i), qty: i.qty, kind: kindOf(i.service), milk: i.milk ?? null,
    }))
    const client = activeClients.find((c) => c.id === selectedClient)
    const name = client?.name ?? customerName.trim()
    const phone = client?.phone ?? customerPhone.trim()
    const extra = {
      payments: payments as unknown as Json,
      tip,
      discount,
      table_label: tabs.find((t) => t.id === activeTabId)?.label ?? null,
      shift_id: shift.id,
      barra_amount: barraTotal,
      ceramica_amount: ceramicaTotal,
    }
    const paymentMethod = payments.length > 1 ? 'mixed' : payments[0]?.method ?? 'cash'
    const pieceRows = cart.flatMap((i) => makesFolio(kindOf(i.service))
      ? Array.from({ length: i.qty }, () => ({
          business_id: businessId,
          client_id: selectedClient || null,
          service_id: i.service.id,
          piece_name: i.service.name,
          customer_name: name || null,
          customer_phone: phone || null,
          celebration_date: celebration || null,
        }))
      : [])

    try {
      let receipt = ''
      let folios: SoldPiece[] = []
      let transactionId: string | null = null
      if (!isOnline) {
        const queued = await queueTransaction({
          business_id: businessId,
          client_id: selectedClient || null,
          employee_id: selectedEmployee || null,
          amount: total,
          payment_method: paymentMethod,
          items,
          extra,
          pieces: pieceRows,
        })
        receipt = queued.local_receipt
        setPendingCount((n) => n + 1)
      } else {
        const { data, error: e } = await supabase.from('transactions').insert({
          business_id: businessId,
          client_id: selectedClient || null,
          employee_id: selectedEmployee || null,
          amount: total,
          payment_method: paymentMethod,
          status: 'completed',
          items,
          ...extra,
        }).select('id, receipt_number').single()
        if (e) throw e
        receipt = data.receipt_number ?? ''
        transactionId = data.id
        if (pieceRows.length) {
          const { data: created, error: pErr } = await supabase.from('pieces')
            .insert(pieceRows.map((p) => ({ ...p, transaction_id: data.id })))
            .select('id, folio, piece_name, firing_order, painted_at')
          if (pErr) throw pErr
          const rows = [...(created ?? [])].sort((a, b) => (a.firing_order ?? 0) - (b.firing_order ?? 0))
          // Place in the kiln queue: painted pieces waiting before the first new one
          const firstOrder = rows[0]?.firing_order ?? null
          let ahead = 0
          if (firstOrder !== null) {
            const { count } = await supabase.from('pieces').select('id', { count: 'exact', head: true })
              .eq('business_id', businessId).eq('status', 'pintada').lt('firing_order', firstOrder)
            ahead = count ?? 0
          }
          folios = rows.map((p, i) => ({
            id: p.id, folio: p.folio ?? '', name: p.piece_name, order: p.firing_order,
            painted: p.painted_at, queuePos: ahead + i + 1,
          }))
        }
        if (activeTabId) {
          await supabase.from('open_tabs').delete().eq('id', activeTabId)
          setTabs((prev) => prev.filter((t) => t.id !== activeTabId))
        }
        router.refresh()
      }
      setSuccess({
        receipt, total, change: changeGiven, folios, offline: !isOnline, phone,
        transactionId, clientId: selectedClient || null, customerName: name,
        lines: cart.map((i) => ({ name: i.service.name, qty: i.qty, price: unitPrice(i), milk: i.milk })),
        discount, tip, payLabel: payments.map((p) => `${payLabel(p.method)} ${money(p.amount)}`).join(' + '), at: new Date().toISOString(),
        mini: cart.filter((i) => isNoKiln(kindOf(i.service))).map((i) => ({ name: i.service.name, pieces: i.qty * miniClayPieces(i.service.category) })),
      })
      setPhotoCounts({}); setPhotoMsg(''); setShowServiceNote(false); setServiceSaved(false)
      skipSave.current = true
      setActiveTabId(null)
      setCart([]); setDiscount(0); setTipIdx(0); setSelectedClient(''); setCustomerName(''); setCustomerPhone(''); setCelebration('')
      setPayments([]); setChangeGiven(0); setPaying(false)
    } catch (err) {
      console.error(err)
      setError('No se pudo guardar la venta. Revisa la conexión e intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  // ─── Success screen ───────────────────────────────────────────────────────
  function pieceFacts(f: SoldPiece) {
    const delivery = deliveryInfo(f.painted, pieceSettings)
    const firing = estimatedFiring(f.queuePos, pieceSettings.kiln_capacity)
    const firingText = `${firingLabel(firing)} (lugar ${f.queuePos} en la cola)`
    const label = pieceLabelLines(
      { folio: f.folio, firing_order: f.order, piece_name: f.name, customer_name: success?.customerName ?? null, painted_at: f.painted },
      delivery.text, firingText)
    return { delivery, firingText, label }
  }

  async function takePiecePhoto(f: SoldPiece, file: File) {
    if (!success) return
    setPhotoBusy(f.id); setPhotoMsg('')
    try {
      await uploadPhoto(supabase, {
        businessId, file, stage: 'pintada', pieceId: f.id, folio: f.folio, label: pieceFacts(f).label,
        transactionId: success.transactionId, clientId: success.clientId, takenBy: getTakenBy() || shift?.opened_by,
      })
      setPhotoCounts((c) => ({ ...c, [f.id]: (c[f.id] ?? 0) + 1 }))
    } catch (e) {
      console.error(e)
      setPhotoMsg('No se pudo subir la foto. Puedes tomarla después desde Piezas y folios.')
    } finally {
      setPhotoBusy(null)
    }
  }

  if (success) {
    const lines = [
      `${businessName} · Ticket ${success.receipt}`,
      `Total: ${money(success.total)}`,
      ...(success.folios.length ? ['', 'Tus piezas:', ...success.folios.map((f) => `• ${f.folio} · ${f.name} · lista del ${deliveryInfo(f.painted, pieceSettings).text}`), 'Te avisamos cuando estén listas.'] : []),
      ...(success.mini.length ? ['', 'MINI CLAY (te la llevas hoy):', ...success.mini.map((m) => `• ${m.pieces} × ${m.name}`), MINI_CLAY_LEGEND] : []),
      '', '¡Gracias por pintar con nosotros!',
    ]
    const miniStickers = success.mini.flatMap((m) => Array.from({ length: m.pieces }, () => ({
      title: 'MINI CLAY · NO HORNEAR',
      lines: [m.name, success.customerName || 'Sin nombre', 'Acrílico · se entrega hoy', new Date(success.at).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })],
    })))
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-3">
          <CheckCircle2 className={`w-12 h-12 mx-auto ${success.offline ? 'text-barro' : 'text-primary'}`} />
          <h2 className="font-display text-2xl text-primary">Venta cobrada</h2>
          <p className="text-sm text-muted-foreground">Ticket {success.receipt}</p>
          {success.offline && (
            <p className="text-xs bg-secondary rounded-lg px-3 py-2">Guardada sin internet. Se sube sola al volver la conexión, con sus folios.</p>
          )}
          <p className="text-3xl font-bold">{money(success.total)}</p>
          {success.change > 0 && <p className="text-lg">Cambio: <strong>{money(success.change)}</strong></p>}
          {miniStickers.length > 0 && (
            <div className="text-left rounded-xl p-4 text-sm space-y-2 border-2 border-barro">
              <div className="font-semibold text-barro">MINI CLAY · NO HORNEAR</div>
              <p>{miniStickers.length} pieza(s) con acrílico: se secan, el staff pone barniz y se van hoy en su bolsita. No llevan folio ni orden de quema.</p>
              <p className="text-xs text-muted-foreground">Pon el sticker &quot;MINI CLAY · no hornear&quot; debajo de cada pieza desde que se entrega para pintar.</p>
              <button onClick={() => printPieceCards(miniStickers)}
                className="w-full h-11 rounded-xl border border-barro text-barro font-semibold flex items-center justify-center gap-2">
                <Printer className="w-4 h-4" /> Imprimir stickers NO HORNEAR ({miniStickers.length})
              </button>
            </div>
          )}
          {success.folios.length > 0 && (
            <div className="text-left bg-secondary rounded-xl p-4 text-sm space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold">Piezas pintadas</div>
                <button onClick={() => printPieceCards(success.folios.map((f) => { const l = pieceFacts(f).label; return { title: l[0], lines: l.slice(1) } }))}
                  className="h-11 px-3 rounded-lg border border-primary text-primary text-sm font-semibold flex items-center gap-1.5">
                  <Printer className="w-4 h-4" /> Imprimir tarjetas de registro
                </button>
              </div>
              {success.folios.map((f) => {
                const facts = pieceFacts(f)
                return (
                  <div key={f.id} className="bg-card rounded-lg p-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-primary">{facts.label[0]}</div>
                      <div>{f.name}</div>
                      <div className="text-xs">Entrega: <strong>{facts.delivery.text}</strong></div>
                      <div className="text-xs">Quema: <strong>{facts.firingText}</strong></div>
                    </div>
                    <div className="shrink-0 w-64"><PhotoCapture compact onFile={(file) => takePiecePhoto(f, file)} busy={photoBusy === f.id} />{photoCounts[f.id] ? <p className="text-xs text-muted-foreground mt-1">{photoCounts[f.id]} foto(s) guardada(s)</p> : null}</div>
                  </div>
                )
              })}
              <div className="text-xs text-muted-foreground">Pon la tarjeta junto a la pieza y tómale foto: la foto se guarda con folio, cliente, fecha, entrega y quema escritos abajo.</div>
              {photoMsg && <div className="text-xs text-barro">{photoMsg}</div>}
            </div>
          )}
          {success.transactionId && !showServiceNote && (
            serviceSaved
              ? <p className="text-sm bg-secondary rounded-xl px-3 py-2">Nota de servicio guardada en el ticket.</p>
              : (
                <button onClick={() => setShowServiceNote(true)}
                  className="w-full h-11 rounded-xl border border-border text-sm font-semibold flex items-center justify-center gap-2">
                  <MessageSquareWarning className="w-4 h-4" /> Nota o foto de servicio al cliente
                </button>
              )
          )}
          {success.transactionId && showServiceNote && (
            <div className="text-left">
              <ServiceNoteForm
                link={{
                  businessId, transactionId: success.transactionId, clientId: success.clientId,
                  receipt: success.receipt, customerName: success.customerName || null, customerPhone: success.phone || null,
                }}
                onCancel={() => setShowServiceNote(false)}
                onSaved={() => { setShowServiceNote(false); setServiceSaved(true) }}
              />
            </div>
          )}
          <div className="flex gap-2 pt-2">
            <a
              href={whatsappLink(success.phone, lines.join('\n'))}
              target="_blank" rel="noreferrer"
              className="flex-1 h-12 rounded-xl border border-primary text-primary font-semibold flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" /> Ticket por WhatsApp
            </a>
            <Button onClick={() => setSuccess(null)} className="flex-1 h-12">Nueva venta</Button>
          </div>
          <button
            onClick={() => printCustomerTicket({
              business: businessName, receipt: success.receipt, at: new Date(success.at), customer: success.customerName,
              lines: success.lines, discount: success.discount, tip: success.tip, total: success.total, payments: success.payLabel,
              pieces: success.folios.map((f) => ({ folio: f.folio, name: f.name, delivery: deliveryInfo(f.painted, pieceSettings).text })),
              miniClayLegend: success.mini.length ? MINI_CLAY_LEGEND : null,
              money,
            })}
            className="w-full h-12 rounded-xl border border-border font-semibold flex items-center justify-center gap-2">
            <Printer className="w-4 h-4" /> Imprimir ticket del cliente
          </button>
        </div>
      </div>
    )
  }

  const chip = (active: boolean) =>
    `h-11 px-4 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${
      active ? 'bg-barro text-white' : 'bg-card border border-border text-foreground hover:bg-secondary'
    }`

  // ─── Main POS UI ──────────────────────────────────────────────────────────
  return (
    <div className="flex-1 flex flex-col min-h-0 bg-background">
      {!isOnline && (
        <div className="flex items-center gap-2 px-4 py-2 bg-secondary border-b border-border text-sm">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span className="font-medium">Sin internet.</span>
          <span className="text-muted-foreground">Las ventas se guardan y se suben solas al volver la conexión.</span>
          {pendingCount > 0 && <span className="ml-auto font-semibold">{pendingCount} pendientes</span>}
        </div>
      )}
      {isOnline && pendingCount > 0 && (
        <div className="flex items-center gap-2 px-4 py-2 bg-secondary border-b border-border text-sm">
          {syncing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CloudOff className="w-4 h-4" />}
          <span>{syncing ? `Subiendo ${pendingCount} ventas…` : `${pendingCount} ventas sin subir`}</span>
          {!syncing && <button onClick={syncQueue} className="ml-auto underline font-medium">Subir ahora</button>}
          {syncError && <span className="text-barro text-xs ml-2">{syncError}</span>}
        </div>
      )}
      {!shift && (
        <div className="flex items-center gap-2 px-4 py-2 bg-card border-b border-border text-sm">
          <AlertTriangle className="w-4 h-4 text-barro" />
          <span>No hay turno abierto. Ábrelo con tu fondo de caja antes de cobrar.</span>
          <Link href="/corte" className="ml-auto font-semibold text-primary underline">Abrir turno</Link>
        </div>
      )}

      {/* Open tabs */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border overflow-x-auto">
        <span className="text-xs text-muted-foreground shrink-0">Cuentas</span>
        <button onClick={() => loadTab(null)} className={chip(activeTabId === null)}>Venta rápida</button>
        {tabs.map((t) => (
          <button key={t.id} onClick={() => loadTab(t)} className={chip(activeTabId === t.id)}>{t.label}</button>
        ))}
        {showNewTab ? (
          <form onSubmit={(e) => { e.preventDefault(); createTab() }} className="flex gap-2 shrink-0">
            <label htmlFor="new-tab" className="sr-only">Mesa o nombre</label>
            <input
              id="new-tab" autoFocus value={newTabLabel} onChange={(e) => setNewTabLabel(e.target.value)}
              placeholder="Mesa 3 · Ana" className="h-11 w-40 rounded-full border border-border bg-card px-4 text-sm"
            />
            <Button type="submit" className="h-11 rounded-full">Abrir</Button>
            <button type="button" onClick={() => setShowNewTab(false)} aria-label="Cancelar" className="h-11 w-11 rounded-full border border-border flex items-center justify-center"><X className="w-4 h-4" /></button>
          </form>
        ) : (
          <button onClick={() => setShowNewTab(true)} className="h-11 px-4 rounded-full border border-dashed border-primary text-primary text-sm font-semibold whitespace-nowrap">+ Nueva cuenta</button>
        )}
      </div>

      {/* Mobile switch */}
      <div className="md:hidden flex border-b border-border bg-card">
        <button onClick={() => setMobilePane('catalog')} className={`flex-1 py-3 text-sm font-semibold ${mobilePane === 'catalog' ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground'}`}>Productos</button>
        <button onClick={() => setMobilePane('ticket')} className={`flex-1 py-3 text-sm font-semibold ${mobilePane === 'ticket' ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground'}`}>
          Ticket ({cart.reduce((s, i) => s + i.qty, 0)})
        </button>
      </div>

      <div className="flex-1 flex min-h-0">
        {/* Catalog */}
        <div className={`flex-1 p-4 md:p-5 overflow-y-auto space-y-4 ${mobilePane !== 'catalog' ? 'hidden md:block' : ''}`}>
          <div className="flex flex-wrap gap-2 items-center">
            {KIND_TABS.map((k) => (
              <button key={k.kind} onClick={() => { setKindTab(k.kind); setSearch('') }}
                className={`h-12 px-5 rounded-full text-[15px] font-semibold ${!search && kindTab === k.kind ? 'bg-primary text-primary-foreground' : 'bg-card border border-border text-primary'}`}>
                {k.label}
              </button>
            ))}
            <div className="relative ml-auto w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <label htmlFor="pos-search" className="sr-only">Buscar producto o clave</label>
              <input id="pos-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar nombre o clave"
                className="w-full h-12 rounded-xl border border-border bg-card pl-9 pr-3 text-sm" />
            </div>
          </div>

          {(kindTab === 'ceramica' || kindTab === 'paquete') && !search && (
            <p className="text-sm text-muted-foreground bg-secondary border border-border rounded-xl px-4 py-2">
              Cada pieza incluye pintura, esmaltes y horneado. Al cobrar se crea su folio. Al cliente: entrega de {DELIVERY_TEXT_CUSTOMER}.
            </p>
          )}
          {kindTab === 'miniclay' && !search && (
            <p className="text-sm bg-secondary border-2 border-barro rounded-xl px-4 py-2">
              <strong className="text-barro">MINI CLAY · NO HORNEAR.</strong> Niños de 3 a 8 años, pintura acrílica, se entrega hoy.
              No crea folio, ni orden de quema, ni aviso de pieza lista. Todos incluyen jugo; la bebida del paquete sale en la comanda de barra.
            </p>
          )}

          {groups.map(([cat, list]) => (
            <section key={cat}>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">{cat}</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {list.map((s) => (
                  <button key={s.id} onClick={() => addToCart(s)}
                    className="text-left min-h-[96px] p-3.5 bg-card rounded-2xl border border-border hover:border-primary transition-colors flex flex-col justify-between">
                    {s.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.image_url} alt="" loading="lazy" className="w-full aspect-square object-cover rounded-xl mb-2 bg-white" />
                    )}
                    {isNoKiln(kindOf(s)) && (
                      <span className="self-start mb-1 rounded-full bg-barro text-white text-[11px] font-bold px-2 py-0.5">{MINI_CLAY_BADGE}</span>
                    )}
                    <span className="text-[15px] font-semibold leading-snug">{s.name}</span>
                    <span className="flex items-baseline justify-between gap-2 mt-2">
                      <span className="text-xs text-muted-foreground">
                        {s.size_label ?? (s.min_qty ? `Mín. ${s.min_qty}` : s.asks_milk ? 'Elige leche' : '')}
                      </span>
                      <span className="text-base font-bold text-primary">{money(s.price)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
          {visible.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              No hay productos aquí. <a href="/settings?tab=services" className="text-primary underline">Agrégalos en Ajustes</a> o carga el catálogo inicial.
            </div>
          )}
        </div>

        {/* Ticket */}
        <aside className={`bg-card border-l border-border flex-col md:w-[360px] md:shrink-0 ${mobilePane !== 'ticket' ? 'hidden md:flex' : 'flex w-full'}`}>
          <div className="p-4 border-b border-border">
            <h2 className="font-display text-xl text-primary">{tabs.find((t) => t.id === activeTabId)?.label ?? 'Venta rápida'}</h2>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {cart.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground py-8">Toca un producto para agregarlo.</p>
            ) : cart.map((item) => {
              const cer = kindOf(item.service) !== 'barra'
              return (
                <div key={item.key} className="flex items-center gap-2 pb-3 border-b border-secondary">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{item.service.name}</div>
                    <div className={`text-xs ${cer ? 'text-barro' : 'text-muted-foreground'}`}>
                      {money(unitPrice(item))} · {isNoKiln(kindOf(item.service)) ? <strong>Mini Clay · {MINI_CLAY_BADGE}</strong> : cer ? (makesFolio(kindOf(item.service)) ? 'Cerámica · crea folio' : 'Cerámica') : item.milk ? `${milkLabel(item.milk)}${item.milk === 'vegetal' ? ` (+${money(plantMilkExtra)})` : ''}` : 'Barra'}
                      {(!cer || isNoKiln(kindOf(item.service))) && (item.sent ?? 0) >= item.qty && ' · en barra'}
                    </div>
                  </div>
                  <button onClick={() => updateQty(item.key, -1)} aria-label="Quitar uno" className="w-11 h-11 rounded-xl border border-border bg-background flex items-center justify-center"><Minus className="w-4 h-4" /></button>
                  <span className="w-6 text-center font-semibold">{item.qty}</span>
                  <button onClick={() => updateQty(item.key, 1)} aria-label="Agregar uno" className="w-11 h-11 rounded-xl border border-border bg-background flex items-center justify-center"><Plus className="w-4 h-4" /></button>
                  <button onClick={() => setCart((c) => c.filter((i) => i.key !== item.key))} aria-label="Quitar producto" className="w-9 h-11 flex items-center justify-center text-barro"><Trash2 className="w-4 h-4" /></button>
                </div>
              )
            })}

            {lowPackages.map((i) => (
              <p key={i.service.id} className="text-xs text-barro">{i.service.name}: el mínimo es {i.service.min_qty} {kindOf(i.service) === 'miniclay' ? 'niños' : 'personas'}.</p>
            ))}

            <div className="space-y-2 pt-1">
              <label className="block text-xs font-medium text-muted-foreground">Cliente
                <select value={selectedClient} onChange={(e) => setSelectedClient(e.target.value)}
                  className="w-full mt-1 h-11 border border-border rounded-lg px-3 text-sm bg-card">
                  <option value="">Sin registrar</option>
                  {activeClients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
                </select>
              </label>
              {folioCount > 0 && !selectedClient && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs font-medium text-muted-foreground">Nombre para el folio
                    <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full mt-1 h-11 border border-border rounded-lg px-3 text-sm bg-card" />
                  </label>
                  <label className="text-xs font-medium text-muted-foreground">WhatsApp
                    <input type="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full mt-1 h-11 border border-border rounded-lg px-3 text-sm bg-card" />
                  </label>
                </div>
              )}
              {folioCount > 0 && (
                <label className="block text-xs font-medium text-muted-foreground">¿Es para una celebración? Fecha
                  <input type="date" value={celebration} onChange={(e) => setCelebration(e.target.value)} className="w-full mt-1 h-11 border border-border rounded-lg px-3 text-sm bg-card" />
                </label>
              )}
              {lateForCelebration && (
                <p className="text-xs text-barro bg-secondary rounded-lg p-2">
                  Faltan {celebrationDays} días para la celebración. Avísale al cliente que la entrega es de {DELIVERY_TEXT_CUSTOMER} y puede no llegar a tiempo.
                </p>
              )}
              {activeEmployees.length > 0 && (
                <label className="block text-xs font-medium text-muted-foreground">Atiende
                  <select value={selectedEmployee} onChange={(e) => setSelectedEmployee(e.target.value)} className="w-full mt-1 h-11 border border-border rounded-lg px-3 text-sm bg-card">
                    <option value="">—</option>
                    {activeEmployees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
                  </select>
                </label>
              )}
              {cart.length > 0 && (
                <label className="block text-xs font-medium text-muted-foreground">Descuento ($)
                  <input type="number" min={0} max={subtotal} value={discount || ''} onChange={(e) => setDiscount(Number(e.target.value))} placeholder="0" className="w-full mt-1 h-11 border border-border rounded-lg px-3 text-sm bg-card" />
                </label>
              )}
            </div>
          </div>

          <div className="p-4 border-t border-border bg-secondary space-y-1.5">
            <div className="flex justify-between text-sm text-muted-foreground"><span>Barra</span><span>{money(barraTotal)}</span></div>
            <div className="flex justify-between text-sm text-muted-foreground"><span>Cerámica</span><span>{money(ceramicaTotal)}</span></div>
            {discount > 0 && <div className="flex justify-between text-sm text-muted-foreground"><span>Descuento</span><span>− {money(discount)}</span></div>}
            <div className="flex justify-between items-baseline pt-1"><span className="font-semibold">Total</span><span className="font-display text-3xl text-primary">{money(afterDiscount)}</span></div>
            <button onClick={sendComanda} disabled={pendingComanda.length === 0}
              className="w-full h-12 rounded-xl border border-primary text-primary font-semibold flex items-center justify-center gap-2 disabled:opacity-40">
              <Printer className="w-4 h-4" /> Mandar comanda a barra{pendingComanda.length ? ` (${pendingComanda.reduce((s, i) => s + i.qty - (i.sent ?? 0), 0)})` : ''}
            </button>
            <Button onClick={startPaying} disabled={cart.length === 0 || !shift} className="w-full h-14 text-lg bg-barro hover:bg-barro/90 text-white">
              Cobrar {money(afterDiscount)}
            </Button>
          </div>
        </aside>
      </div>

      {/* Milk chooser */}
      {milkFor && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Elegir leche"
          onClick={(e) => { if (e.target === e.currentTarget) setMilkFor(null) }}>
          <div className="bg-background rounded-3xl p-6 w-full max-w-sm space-y-3">
            <div className="flex items-center gap-2 text-primary"><Coffee className="w-5 h-5" /><h2 className="font-display text-xl">{milkFor.name}</h2></div>
            <p className="text-sm text-muted-foreground">¿Con qué leche? Así le llega a barra.</p>
            {MILK_OPTIONS.map((o) => (
              <button key={o.milk} onClick={() => { addToCart(milkFor, o.milk); setMilkFor(null) }}
                className={`w-full h-14 rounded-2xl text-lg font-semibold ${o.milk === 'vegetal' ? 'bg-barro text-white' : 'border border-primary text-primary'}`}>
                {o.label}{o.milk === 'vegetal' ? ` +${money(plantMilkExtra)}` : ''}
              </button>
            ))}
            <button onClick={() => setMilkFor(null)} className="w-full h-11 text-sm underline">Cancelar</button>
          </div>
        </div>
      )}

      {/* Payment sheet */}
      {paying && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-0 md:p-6" role="dialog" aria-modal="true" aria-label="Cobro">
          <div className="bg-background w-full md:max-w-3xl max-h-[95vh] overflow-y-auto rounded-t-3xl md:rounded-3xl flex flex-col md:flex-row">
            <section className="bg-primary text-primary-foreground p-6 md:w-72 md:shrink-0 space-y-4 md:rounded-l-3xl">
              <div>
                <div className="text-sm opacity-85">{tabs.find((t) => t.id === activeTabId)?.label ?? 'Venta rápida'}</div>
                <div className="font-display text-5xl">{money(total)}</div>
                {tip > 0 && <div className="text-sm opacity-85">Incluye propina {money(tip)}</div>}
              </div>
              <div>
                <div className="text-sm opacity-85 mb-2">Propina</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {TIP_OPTIONS.map((p, i) => (
                    <button key={p} disabled={payments.length > 0} onClick={() => setTipIdx(i)}
                      className={`h-11 rounded-xl text-sm font-semibold ${tipIdx === i ? 'bg-background text-primary' : 'border border-white/40'}`}>
                      {p === 0 ? 'Sin' : `${p * 100}%`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1 text-sm">
                {payments.map((p, i) => (
                  <div key={i} className="flex justify-between"><span>{payLabel(p.method)}</span><span>{money(p.amount)}</span></div>
                ))}
                <div className="flex justify-between font-semibold text-base pt-1 border-t border-white/30"><span>Falta</span><span>{money(remaining)}</span></div>
              </div>
              {folioCount > 0 && (
                <p className="text-xs bg-white/10 rounded-xl p-3">Se crean {folioCount} folio(s). Entrega al cliente: {DELIVERY_TEXT_CUSTOMER}.</p>
              )}
            </section>

            <section className="flex-1 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl text-primary">Forma de pago</h2>
                <button onClick={() => setPaying(false)} aria-label="Cerrar" className="w-11 h-11 rounded-full border border-border flex items-center justify-center"><X className="w-4 h-4" /></button>
              </div>

              {remaining > 0 ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {PAY_METHODS.map((m) => (
                      <button key={m.method} onClick={() => { setMethod(m.method); setMpMessage(''); setMpOrder(null); setMpLink('') }}
                        className={`h-20 rounded-2xl px-4 text-left flex flex-col justify-center ${method === m.method ? 'bg-primary text-primary-foreground' : 'bg-card border border-border'}`}>
                        <span className="font-bold">{m.label}</span>
                        <span className="text-xs opacity-80">{m.hint}</span>
                      </button>
                    ))}
                  </div>

                  <label className="block text-sm font-medium">Monto de este pago
                    <input type="number" min={0} max={remaining} value={amountInput} onChange={(e) => setAmountInput(e.target.value)}
                      placeholder={String(remaining)} className="w-full mt-1 h-12 rounded-xl border border-border bg-card px-3 text-lg" />
                    <span className="text-xs text-muted-foreground">Déjalo vacío para cobrar todo lo que falta. Pon menos para un pago mixto.</span>
                  </label>

                  {method === 'cash' && (
                    <div className="space-y-2">
                      <div className="text-sm font-medium">Efectivo recibido</div>
                      <div className="flex flex-wrap gap-2">
                        {Array.from(new Set([amountNow, 100, 200, 500, 1000].filter((v) => v >= amountNow))).slice(0, 5).map((v) => (
                          <button key={v} onClick={() => setCashReceived(String(v))}
                            className={`h-12 px-4 rounded-xl font-semibold ${Number(cashReceived) === v ? 'bg-primary text-primary-foreground' : 'bg-card border border-border'}`}>
                            {v === amountNow ? `Exacto ${money(v)}` : money(v)}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-3">
                        <label className="flex-1 text-xs text-muted-foreground">Otro monto
                          <input type="number" value={cashReceived} onChange={(e) => setCashReceived(e.target.value)} className="w-full mt-1 h-12 rounded-xl border border-border bg-card px-3 text-lg text-foreground" />
                        </label>
                        <div className="flex-1 rounded-xl bg-secondary p-3">
                          <div className="text-xs text-muted-foreground">Cambio</div>
                          <div className="text-2xl font-bold text-primary">{money(cashChange)}</div>
                        </div>
                      </div>
                      <Button onClick={() => addPayment()} className="w-full h-12">Registrar {money(amountNow)} en efectivo</Button>
                    </div>
                  )}

                  {method === 'mp_point' && (
                    <div className="space-y-2">
                      <Button onClick={sendToPoint} disabled={!!mpOrder} className="w-full h-12">Enviar {money(amountNow)} a la terminal Point</Button>
                      {mpMessage && <p className="text-sm bg-secondary rounded-xl p-3">{mpMessage}</p>}
                      <button onClick={() => addPayment(mpOrder?.id)} className="w-full h-12 rounded-xl border border-primary text-primary font-semibold">Pago aprobado en la terminal</button>
                    </div>
                  )}

                  {method === 'mp_qr' && (
                    <div className="space-y-2">
                      <Button onClick={createPayLink} className="w-full h-12">Crear link de pago por {money(amountNow)}</Button>
                      {mpMessage && <p className="text-sm bg-secondary rounded-xl p-3">{mpMessage}</p>}
                      {mpLink && (
                        <div className="flex gap-2">
                          <a href={mpLink} target="_blank" rel="noreferrer" className="flex-1 h-12 rounded-xl border border-primary text-primary font-semibold flex items-center justify-center">Abrir QR</a>
                          <a href={whatsappLink(customerPhone, `Tu link de pago de ${businessName}: ${mpLink}`)} target="_blank" rel="noreferrer" className="flex-1 h-12 rounded-xl border border-primary text-primary font-semibold flex items-center justify-center">Mandar por WhatsApp</a>
                        </div>
                      )}
                      <button onClick={() => addPayment()} className="w-full h-12 rounded-xl border border-primary text-primary font-semibold">Ya pagó</button>
                    </div>
                  )}

                  {method === 'transfer' && (
                    <div className="space-y-2">
                      <label className="block text-sm font-medium">Referencia o clave de rastreo
                        <input value={reference} onChange={(e) => setReference(e.target.value)} className="w-full mt-1 h-12 rounded-xl border border-border bg-card px-3" />
                      </label>
                      <Button onClick={() => addPayment()} className="w-full h-12">Confirmar transferencia de {money(amountNow)}</Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-2xl bg-secondary p-4 text-center space-y-1">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-primary" />
                  <div className="font-semibold">Pagado completo</div>
                  {changeGiven > 0 && <div>Cambio a entregar: <strong>{money(changeGiven)}</strong></div>}
                </div>
              )}

              {payments.length > 0 && (
                <button onClick={() => { setPayments([]); setChangeGiven(0) }} className="text-sm text-barro underline">Borrar pagos registrados</button>
              )}
              {error && <p className="text-sm text-barro">{error}</p>}
              <Button onClick={finish} disabled={remaining > 0 || loading} className="w-full h-14 text-lg bg-barro hover:bg-barro/90 text-white">
                {loading ? 'Guardando…' : isOnline ? 'Confirmar y cerrar cuenta' : 'Guardar sin internet'}
              </Button>
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
