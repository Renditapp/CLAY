'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { MessageCircle, Plus } from 'lucide-react'
import { fmtDate, whatsappLink } from '@/lib/arcilla'
import { ServiceNoteForm } from '@/components/arcilla/service-note-form'
import { serviceKindLabel, signedUrls, SERVICE_KINDS } from '@/lib/photos'

interface Note {
  id: string; kind: string; body: string; status: string; resolution: string | null; resolved_at: string | null
  created_by: string | null; created_at: string; receipt: string | null; customer_name: string | null; customer_phone: string | null
  piece_id: string | null; pieces: { folio: string | null; piece_name: string } | null
  piece_photos: { id: string; storage_path: string }[]
}

type Filter = 'abierta' | 'resuelta' | 'todas'

/** Lista de quejas, comentarios y felicitaciones, con su foto y si ya se resolvieron. */
export function ServiceNotes({ businessId, notes: initial }: { businessId: string; notes: Note[] }) {
  const supabase = createClient()
  const [notes, setNotes] = useState<Note[]>(initial)
  const [filter, setFilter] = useState<Filter>('abierta')
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [resolving, setResolving] = useState<string | null>(null)
  const [resolution, setResolution] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [zoom, setZoom] = useState('')

  useEffect(() => {
    signedUrls(supabase, notes.flatMap((n) => n.piece_photos.map((p) => p.storage_path))).then(setUrls)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes])

  const list = useMemo(() => notes.filter((n) => filter === 'todas' || n.status === filter), [notes, filter])
  const openQuejas = notes.filter((n) => n.status === 'abierta' && n.kind === 'queja').length

  async function reload() {
    const { data } = await supabase.from('service_notes')
      .select('id, kind, body, status, resolution, resolved_at, created_by, created_at, receipt, customer_name, customer_phone, piece_id, pieces(folio, piece_name), piece_photos(id, storage_path)')
      .eq('business_id', businessId).order('created_at', { ascending: false }).limit(200)
    if (data) setNotes(data as unknown as Note[])
  }

  async function resolve(id: string) {
    const patch = { status: 'resuelta', resolution: resolution.trim() || null, resolved_at: new Date().toISOString() }
    const { error } = await supabase.from('service_notes').update(patch).eq('id', id)
    if (error) return
    setNotes((prev) => prev.map((n) => n.id === id ? { ...n, ...patch } : n))
    setResolving(null); setResolution('')
  }

  return (
    <div className="flex-1 p-4 md:p-6 space-y-4 bg-background overflow-y-auto">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-primary text-primary-foreground p-4">
          <div className="text-sm opacity-85">Quejas abiertas</div>
          <div className="text-2xl font-bold">{openQuejas}</div>
        </div>
        {SERVICE_KINDS.filter((k) => k.kind !== 'queja').map((k) => (
          <div key={k.kind} className="rounded-2xl bg-card border border-border p-4">
            <div className="text-sm text-muted-foreground">{k.label}s (últimas 200)</div>
            <div className="text-2xl font-bold">{notes.filter((n) => n.kind === k.kind).length}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        {(['abierta', 'resuelta', 'todas'] as Filter[]).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`h-11 px-4 rounded-full text-sm font-semibold ${filter === f ? 'bg-barro text-white' : 'bg-card border border-border'}`}>
            {f === 'abierta' ? 'Abiertas' : f === 'resuelta' ? 'Resueltas' : 'Todas'}
          </button>
        ))}
        <Button onClick={() => setShowNew((v) => !v)} className="h-11 gap-2 ml-auto"><Plus className="w-4 h-4" /> Nueva nota</Button>
      </div>

      {showNew && (
        <div className="bg-card border border-border rounded-2xl p-4 max-w-xl">
          <p className="text-xs text-muted-foreground mb-2">Para ligarla a un ticket o pieza, créala desde la venta cobrada o desde Fotos en Piezas y folios.</p>
          <ServiceNoteForm link={{ businessId }} onCancel={() => setShowNew(false)} onSaved={() => { setShowNew(false); reload() }} />
        </div>
      )}

      {list.length === 0 && <p className="text-sm text-muted-foreground">No hay notas aquí.</p>}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {list.map((n) => (
          <article key={n.id} className="bg-card border border-border rounded-xl p-4 space-y-2">
            <div className="flex justify-between gap-2">
              <div>
                <span className={`font-bold ${n.kind === 'queja' ? 'text-barro' : 'text-primary'}`}>{serviceKindLabel(n.kind)}</span>
                <span className="text-xs text-muted-foreground"> · {fmtDate(n.created_at)}{n.created_by ? ` · ${n.created_by}` : ''}</span>
              </div>
              <span className={`text-xs font-semibold px-2 py-1 rounded-full ${n.status === 'abierta' ? 'bg-secondary' : 'bg-primary text-primary-foreground'}`}>
                {n.status === 'abierta' ? 'Abierta' : 'Resuelta'}
              </span>
            </div>
            <div className="text-sm text-muted-foreground">
              {n.customer_name ?? 'Sin nombre'}{n.receipt ? ` · ticket ${n.receipt}` : ''}{n.pieces?.folio ? ` · ${n.pieces.folio} ${n.pieces.piece_name}` : ''}
            </div>
            <p className="text-sm">{n.body}</p>
            {n.piece_photos.length > 0 && (
              <div className="flex gap-2">
                {n.piece_photos.map((p) => urls[p.storage_path] && (
                  <button key={p.id} onClick={() => setZoom(urls[p.storage_path])}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={urls[p.storage_path]} alt="Foto de la nota" className="w-20 h-20 object-cover rounded-lg border border-border" />
                  </button>
                ))}
              </div>
            )}
            {n.status === 'resuelta' && n.resolution && <p className="text-sm bg-secondary rounded-lg px-3 py-2">Solución: {n.resolution}</p>}
            <div className="flex flex-wrap gap-2">
              {n.customer_phone && (
                <a href={whatsappLink(n.customer_phone, `Hola ${n.customer_name ?? ''}, `)} target="_blank" rel="noreferrer"
                  className="h-11 px-3 rounded-lg border border-primary text-primary text-sm font-semibold flex items-center gap-1.5">
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </a>
              )}
              {n.status === 'abierta' && resolving !== n.id && (
                <button onClick={() => { setResolving(n.id); setResolution('') }} className="h-11 px-3 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
                  Marcar resuelta
                </button>
              )}
            </div>
            {resolving === n.id && (
              <div className="flex gap-2">
                <label htmlFor={`sol-${n.id}`} className="sr-only">Cómo se resolvió</label>
                <input id={`sol-${n.id}`} value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="¿Cómo se resolvió?"
                  className="flex-1 h-11 rounded-lg border border-border bg-background px-3 text-sm" />
                <Button onClick={() => resolve(n.id)} className="h-11">Guardar</Button>
              </div>
            )}
          </article>
        ))}
      </div>

      {zoom && (
        <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4" onClick={() => setZoom('')}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="Foto de la nota" className="max-h-[85vh] max-w-full rounded-xl" />
        </div>
      )}
    </div>
  )
}
