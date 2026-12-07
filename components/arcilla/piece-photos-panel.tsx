'use client'

import { useCallback, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { X, Trash2, MessageSquareWarning } from 'lucide-react'
import { PhotoCapture } from './photo-capture'
import { ServiceNoteForm } from './service-note-form'
import { fmtDate } from '@/lib/arcilla'
import {
  PHOTO_STAGES, PHOTO_COLUMNS, stageLabel, serviceKindLabel, getTakenBy, setTakenBy,
  uploadPhoto, deletePhoto, signedUrls, type PhotoStage, type PiecePhoto,
} from '@/lib/photos'

export interface PanelPiece {
  id: string
  folio: string | null
  piece_name: string
  customer_name: string | null
  customer_phone: string | null
  status: string
  client_id?: string | null
  transaction_id?: string | null
}

interface ServiceNote {
  id: string; kind: string; body: string; status: string; created_by: string | null; created_at: string
}

const dateTime = (iso: string) => new Date(iso).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Ficha de fotos de una pieza: tomar o subir foto por etapa, historial y notas de servicio. */
export function PiecePhotosPanel({ businessId, piece, labelLines, onClose, onCountChange }: {
  businessId: string
  piece: PanelPiece
  /** Folio, cliente, fechas: drawn under each new photo. */
  labelLines?: string[]
  onClose: () => void
  onCountChange?: (pieceId: string, count: number) => void
}) {
  const supabase = createClient()
  const [photos, setPhotos] = useState<PiecePhoto[]>([])
  const [notes, setNotes] = useState<ServiceNote[]>([])
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [stage, setStage] = useState<PhotoStage>((PHOTO_STAGES.find((s) => s.stage === piece.status)?.stage ?? 'pintada'))
  const [who, setWho] = useState(() => getTakenBy())
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [zoom, setZoom] = useState<PiecePhoto | null>(null)
  const [showNoteForm, setShowNoteForm] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)

  const load = useCallback(async () => {
    const [{ data: ph }, { data: sn }] = await Promise.all([
      supabase.from('piece_photos').select(PHOTO_COLUMNS).eq('piece_id', piece.id).order('taken_at'),
      supabase.from('service_notes').select('id, kind, body, status, created_by, created_at')
        .eq('piece_id', piece.id).order('created_at', { ascending: false }),
    ])
    const list = (ph ?? []) as PiecePhoto[]
    setPhotos(list)
    setNotes((sn ?? []) as ServiceNote[])
    setUrls(await signedUrls(supabase, list.map((p) => p.storage_path)))
    onCountChange?.(piece.id, list.length)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [piece.id])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (zoom) setZoom(null); else onClose() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zoom, onClose])

  async function onFile(file: File) {
    setBusy(true); setMsg('')
    if (who.trim()) setTakenBy(who)
    try {
      const p = await uploadPhoto(supabase, {
        businessId, file, stage, pieceId: piece.id, folio: piece.folio,
        clientId: piece.client_id, transactionId: piece.transaction_id, note, takenBy: who,
        label: labelLines,
      })
      const signed = await signedUrls(supabase, [p.storage_path])
      setUrls((u) => ({ ...u, ...signed }))
      setPhotos((prev) => {
        const next = [...prev, p]
        onCountChange?.(piece.id, next.length)
        return next
      })
      setNote('')
      setMsg(`Foto guardada en "${stageLabel(stage)}".`)
    } catch (e) {
      console.error(e)
      setMsg('No se pudo subir la foto. Revisa la conexión e intenta de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  async function remove(p: PiecePhoto) {
    try {
      await deletePhoto(supabase, p)
      setZoom(null)
      setPhotos((prev) => {
        const next = prev.filter((x) => x.id !== p.id)
        onCountChange?.(piece.id, next.length)
        return next
      })
    } catch {
      setMsg('No se pudo borrar la foto.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" role="dialog" aria-modal="true" aria-label={`Fotos de ${piece.folio ?? piece.piece_name}`}>
      <div className="w-full max-w-lg h-full bg-background overflow-y-auto p-4 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-primary tracking-wide">{piece.folio}</div>
            <h2 className="font-display text-xl text-primary">{piece.piece_name}</h2>
            <div className="text-sm text-muted-foreground">{piece.customer_name ?? 'Sin nombre'}{piece.customer_phone ? ` · ${piece.customer_phone}` : ''}</div>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="w-11 h-11 rounded-full border border-border flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>

        <section className="bg-card border border-border rounded-2xl p-4 space-y-3">
          <h3 className="font-bold text-primary">Nueva foto</h3>
          <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label="Etapa de la foto">
            {PHOTO_STAGES.map((s) => (
              <button key={s.stage} type="button" role="radio" aria-checked={stage === s.stage} onClick={() => setStage(s.stage)}
                className={`h-11 px-4 rounded-full text-sm font-semibold ${stage === s.stage ? 'bg-barro text-white' : 'bg-secondary'}`}>
                {s.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="text-xs text-muted-foreground">¿Quién toma la foto?
              <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Tu nombre"
                className="mt-1 w-full h-12 rounded-xl border border-border bg-background px-3 text-sm text-foreground" />
            </label>
            <label className="text-xs text-muted-foreground">Nota (opcional)
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. se despostilló el borde"
                className="mt-1 w-full h-12 rounded-xl border border-border bg-background px-3 text-sm text-foreground" />
            </label>
          </div>
          <PhotoCapture onFile={onFile} busy={busy} compact />
          {labelLines && <p className="text-xs text-muted-foreground">La foto se guarda con estos datos abajo: {labelLines.join(' · ')}</p>}
          {msg && <p className="text-sm bg-secondary rounded-xl px-3 py-2">{msg}</p>}
        </section>

        <section className="space-y-3">
          <h3 className="font-bold text-primary">Historial</h3>
          {photos.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay fotos de esta pieza.</p>}
          {PHOTO_STAGES.map((s) => {
            const list = photos.filter((p) => p.stage === s.stage)
            if (list.length === 0) return null
            return (
              <div key={s.stage} className="space-y-1">
                <div className="text-sm font-semibold">{s.label}</div>
                <div className="grid grid-cols-3 gap-2">
                  {list.map((p) => (
                    <button key={p.id} onClick={() => { setConfirmDel(false); setZoom(p) }} className="text-left">
                      {urls[p.storage_path]
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={urls[p.storage_path]} alt={`${s.label} ${dateTime(p.taken_at)}`} className="w-full aspect-square object-cover rounded-lg border border-border" />
                        : <div className="w-full aspect-square rounded-lg bg-secondary" />}
                      <div className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                        {dateTime(p.taken_at)}{p.taken_by ? ` · ${p.taken_by}` : ''}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </section>

        <section className="bg-card border border-border rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-primary">Servicio al cliente</h3>
            {!showNoteForm && (
              <button onClick={() => setShowNoteForm(true)} className="h-11 px-3 rounded-lg border border-primary text-primary text-sm font-semibold flex items-center gap-1.5">
                <MessageSquareWarning className="w-4 h-4" /> Nueva nota
              </button>
            )}
          </div>
          {showNoteForm && (
            <ServiceNoteForm
              link={{
                businessId, pieceId: piece.id, transactionId: piece.transaction_id, clientId: piece.client_id,
                customerName: piece.customer_name, customerPhone: piece.customer_phone, receipt: piece.folio,
              }}
              onCancel={() => setShowNoteForm(false)}
              onSaved={() => { setShowNoteForm(false); load() }}
            />
          )}
          {notes.length === 0 && !showNoteForm && <p className="text-sm text-muted-foreground">Sin notas.</p>}
          {notes.map((n) => (
            <div key={n.id} className="text-sm border-t border-border pt-2">
              <span className={`font-semibold ${n.kind === 'queja' ? 'text-barro' : ''}`}>{serviceKindLabel(n.kind)}</span>
              <span className="text-xs text-muted-foreground"> · {fmtDate(n.created_at)}{n.created_by ? ` · ${n.created_by}` : ''} · {n.status}</span>
              <div>{n.body}</div>
            </div>
          ))}
        </section>
      </div>

      {zoom && (
        <div className="fixed inset-0 z-[60] bg-black/85 flex flex-col items-center justify-center p-4 gap-3" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urls[zoom.storage_path]} alt={stageLabel(zoom.stage)} className="max-h-[75vh] max-w-full rounded-xl" />
          <div className="text-white text-sm text-center" onClick={(e) => e.stopPropagation()}>
            <div>{stageLabel(zoom.stage)} · {dateTime(zoom.taken_at)}{zoom.taken_by ? ` · ${zoom.taken_by}` : ''}</div>
            {zoom.note && <div className="opacity-80">{zoom.note}</div>}
            {confirmDel
              ? (
                <button onClick={() => remove(zoom)} className="mt-2 h-11 px-4 rounded-lg bg-barro text-white font-semibold inline-flex items-center gap-1.5">
                  <Trash2 className="w-4 h-4" /> Sí, borrar esta foto
                </button>
              )
              : (
                <button onClick={() => setConfirmDel(true)} className="mt-2 h-11 px-4 rounded-lg bg-white/15 text-white font-semibold inline-flex items-center gap-1.5">
                  <Trash2 className="w-4 h-4" /> Borrar foto
                </button>
              )}
          </div>
        </div>
      )}
    </div>
  )
}
