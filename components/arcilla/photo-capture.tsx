'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, ImagePlus, Loader2, X } from 'lucide-react'

/**
 * Cámara en vivo a pantalla completa: se ve la imagen y un botón grande
 * "Tomar foto". Si el navegador no deja usar la cámara, abre la cámara del
 * sistema con el selector de archivos (onFallback).
 */
export function LiveCamera({ onShot, onClose, onFallback, hint }: {
  onShot: (file: File) => void
  onClose: () => void
  onFallback: () => void
  hint?: string
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined
    if (!md?.getUserMedia) { onFallback(); return }
    md.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false })
      .then((st) => {
        if (!alive) { st.getTracks().forEach((t) => t.stop()); return }
        streamRef.current = st
        if (videoRef.current) videoRef.current.srcObject = st
        setReady(true)
      })
      .catch(() => { if (alive) onFallback() })
    return () => { alive = false; streamRef.current?.getTracks().forEach((t) => t.stop()) }
  }, [onFallback])

  function shoot() {
    const v = videoRef.current
    if (!v || !v.videoWidth) return
    const c = document.createElement('canvas')
    c.width = v.videoWidth; c.height = v.videoHeight
    c.getContext('2d')?.drawImage(v, 0, 0)
    c.toBlob((b) => { if (b) onShot(new File([b], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' })) }, 'image/jpeg', 0.9)
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Cámara" className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center gap-3 p-3">
      <video ref={videoRef} autoPlay playsInline muted className="max-h-[76vh] max-w-full rounded-xl bg-black" />
      <p className="text-sm text-white/80">{ready ? (hint ?? 'Acomoda la pieza y toca Tomar foto.') : 'Abriendo la cámara…'}</p>
      <div className="flex gap-3">
        <button type="button" onClick={onClose} className="h-12 px-4 rounded-xl border border-white/60 text-white text-sm font-semibold flex items-center gap-2"><X className="w-4 h-4" />Cancelar</button>
        <button type="button" onClick={shoot} disabled={!ready} className="h-16 px-6 rounded-xl bg-barro text-white text-lg font-bold flex items-center gap-2 disabled:opacity-50"><Camera className="w-5 h-5" />Tomar foto</button>
      </div>
    </div>
  )
}

/** Abre la cámara en vivo; si no se puede, cae al input con capture. */
function useCamera(onFile: (file: File) => void) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const fallback = useCallback(() => { setOpen(false); inputRef.current?.click() }, [])
  const camera = open ? (
    <LiveCamera hint="Pon la tarjeta junto a la pieza y toca Tomar foto." onClose={() => setOpen(false)} onFallback={fallback}
      onShot={(f) => { setOpen(false); onFile(f) }} />
  ) : null
  return { inputRef, openCamera: () => setOpen(true), camera }
}

/**
 * Dos botones: "Tomar foto" abre la cámara en vivo (trasera) de la tablet o el celular,
 * "De la galería" abre las fotos guardadas. Devuelve el archivo elegido.
 */
export function PhotoCapture({ onFile, busy, disabled, compact }: {
  onFile: (file: File) => void
  busy?: boolean
  disabled?: boolean
  compact?: boolean
}) {
  const galleryRef = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState('')
  const { inputRef: cameraRef, openCamera, camera } = useCamera((f) => { setErr(''); onFile(f) })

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
        <button type="button" disabled={disabled || busy} onClick={openCamera}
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
      {camera}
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
  const { inputRef: ref, openCamera, camera } = useCamera(onFile)
  return (
    <>
      <button type="button" disabled={busy} onClick={openCamera}
        className="h-11 px-3 rounded-lg border border-primary text-primary text-sm font-semibold flex items-center gap-1.5 disabled:opacity-50 shrink-0">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
        {label}{count ? ` (${count})` : ''}
      </button>
      <input ref={ref} type="file" accept="image/*" capture="environment" className="hidden" aria-label={label}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }} />
      {camera}
    </>
  )
}
