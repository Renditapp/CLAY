'use client'

import { useRef, useState } from 'react'
import { Camera, ImagePlus, Loader2 } from 'lucide-react'

/**
 * Dos botones: "Tomar foto" abre la cámara trasera de la tablet o el celular,
 * "De la galería" abre las fotos guardadas. Devuelve el archivo elegido.
 */
export function PhotoCapture({ onFile, busy, disabled, compact }: {
  onFile: (file: File) => void
  busy?: boolean
  disabled?: boolean
  compact?: boolean
}) {
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState('')

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) { setErr('Ese archivo no es una foto.'); return }
    setErr('')
    onFile(f)
  }

  const btn = `h-12 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 ${compact ? 'flex-1' : ''}`
  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <button type="button" disabled={disabled || busy} onClick={() => cameraRef.current?.click()}
          className={`${btn} bg-primary text-primary-foreground`}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
          {busy ? 'Subiendo…' : 'Tomar foto'}
        </button>
        <button type="button" disabled={disabled || busy} onClick={() => galleryRef.current?.click()}
          className={`${btn} border border-primary text-primary`}>
          <ImagePlus className="w-4 h-4" /> De la galería
        </button>
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} aria-label="Tomar foto con la cámara" />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={pick} aria-label="Elegir foto de la galería" />
      {err && <p className="text-xs text-barro">{err}</p>}
    </div>
  )
}

/** Un solo botón chico con la cámara, para la pantalla de venta cobrada. */
export function QuickPhotoButton({ onFile, busy, count, label = 'Foto' }: {
  onFile: (file: File) => void
  busy?: boolean
  count?: number
  label?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" disabled={busy} onClick={() => ref.current?.click()}
        className="h-11 px-3 rounded-lg border border-primary text-primary text-sm font-semibold flex items-center gap-1.5 disabled:opacity-50 shrink-0">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
        {label}{count ? ` (${count})` : ''}
      </button>
      <input ref={ref} type="file" accept="image/*" capture="environment" className="hidden" aria-label={label}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }} />
    </>
  )
}
