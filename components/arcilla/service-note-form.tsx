'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { PhotoCapture } from './photo-capture'
import { SERVICE_KINDS, getTakenBy, setTakenBy, uploadPhoto, type ServiceKind } from '@/lib/photos'

export interface ServiceNoteLink {
  businessId: string
  transactionId?: string | null
  pieceId?: string | null
  clientId?: string | null
  receipt?: string | null
  customerName?: string | null
  customerPhone?: string | null
}

/** Queja, comentario o felicitación ligada al ticket (y a la pieza si aplica), con foto opcional. */
export function ServiceNoteForm({ link, onSaved, onCancel }: {
  link: ServiceNoteLink
  onSaved?: () => void
  onCancel?: () => void
}) {
  const supabase = createClient()
  const [kind, setKind] = useState<ServiceKind>('comentario')
  const [body, setBody] = useState('')
  const [who, setWho] = useState(() => getTakenBy())
  const [file, setFileState] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  function setFile(f: File | null) {
    setPreview((old) => { if (old) URL.revokeObjectURL(old); return f ? URL.createObjectURL(f) : '' })
    setFileState(f)
  }
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  async function save() {
    if (!body.trim()) { setMsg('Escribe qué pasó o qué dijo el cliente.'); return }
    setSaving(true); setMsg('')
    if (who.trim()) setTakenBy(who)
    const { data, error } = await supabase.from('service_notes').insert({
      business_id: link.businessId,
      transaction_id: link.transactionId ?? null,
      piece_id: link.pieceId ?? null,
      client_id: link.clientId ?? null,
      receipt: link.receipt ?? null,
      customer_name: link.customerName ?? null,
      customer_phone: link.customerPhone ?? null,
      kind,
      body: body.trim(),
      created_by: who.trim() || null,
    }).select('id').single()
    if (error || !data) { setSaving(false); setMsg('No se pudo guardar la nota. Revisa la conexión.'); return }
    if (file) {
      try {
        await uploadPhoto(supabase, {
          businessId: link.businessId, file, stage: 'servicio', serviceNoteId: data.id,
          transactionId: link.transactionId, clientId: link.clientId, takenBy: who,
        })
      } catch {
        setSaving(false)
        setMsg('La nota se guardó, pero la foto no se pudo subir.')
        onSaved?.()
        return
      }
    }
    setSaving(false)
    setBody(''); setFile(null)
    onSaved?.()
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2 flex-wrap" role="radiogroup" aria-label="Tipo de nota">
        {SERVICE_KINDS.map((k) => (
          <button key={k.kind} type="button" role="radio" aria-checked={kind === k.kind} onClick={() => setKind(k.kind)}
            className={`h-11 px-4 rounded-full text-sm font-semibold ${kind === k.kind ? 'bg-barro text-white' : 'bg-card border border-border'}`}>
            {k.label}
          </button>
        ))}
      </div>
      <label className="block text-xs text-muted-foreground">¿Qué pasó?
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3}
          placeholder="Ej. la taza salió con una mancha; se le ofrece volver a pintar otra sin costo"
          className="mt-1 w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground" />
      </label>
      <label className="block text-xs text-muted-foreground">¿Quién la registra?
        <input value={who} onChange={(e) => setWho(e.target.value)} placeholder="Tu nombre"
          className="mt-1 w-full h-12 rounded-xl border border-border bg-card px-3 text-sm text-foreground" />
      </label>
      <div className="space-y-2">
        <div className="text-xs text-muted-foreground">Foto (opcional)</div>
        {preview
          ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Foto de la nota" className="w-20 h-20 object-cover rounded-lg border border-border" />
              <button type="button" onClick={() => setFile(null)} className="text-sm text-barro font-semibold h-11 px-2">Quitar foto</button>
            </div>
          )
          : <PhotoCapture onFile={setFile} compact />}
      </div>
      {msg && <p className="text-sm bg-secondary rounded-xl px-3 py-2">{msg}</p>}
      <div className="flex gap-2">
        {onCancel && <button type="button" onClick={onCancel} className="flex-1 h-12 rounded-xl border border-border text-sm font-semibold">Cancelar</button>}
        <Button onClick={save} disabled={saving} className="flex-1 h-12">{saving ? 'Guardando…' : 'Guardar nota'}</Button>
      </div>
    </div>
  )
}
