/**
 * Arcilla 06 — fotos de piezas y de servicio al cliente.
 *
 * Las fotos se comprimen en el navegador (JPEG, lado mayor 1600 px) antes de subirse
 * al bucket privado `arcilla-fotos` de Supabase Storage, en <business_id>/<AAAA-MM>/<uuid>.jpg.
 * Se muestran con URLs firmadas de 1 hora.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

export const PHOTO_BUCKET = 'arcilla-fotos'
export const PHOTO_MAX_SIDE = 1600
export const PHOTO_QUALITY = 0.75
const SIGNED_URL_SECONDS = 60 * 60
const TAKEN_BY_KEY = 'arcilla.fotos.taken_by'

export type PhotoStage = 'pintada' | 'en_horno' | 'lista' | 'entregada' | 'servicio'

export const PHOTO_STAGES: { stage: PhotoStage; label: string }[] = [
  { stage: 'pintada', label: 'Pintada' },
  { stage: 'en_horno', label: 'En horno' },
  { stage: 'lista', label: 'Lista' },
  { stage: 'entregada', label: 'Entregada' },
]

export function stageLabel(stage: string): string {
  return PHOTO_STAGES.find((s) => s.stage === stage)?.label ?? (stage === 'servicio' ? 'Servicio' : stage)
}

export type ServiceKind = 'queja' | 'comentario' | 'felicitacion'
export const SERVICE_KINDS: { kind: ServiceKind; label: string }[] = [
  { kind: 'queja', label: 'Queja' },
  { kind: 'comentario', label: 'Comentario' },
  { kind: 'felicitacion', label: 'Felicitación' },
]
export function serviceKindLabel(kind: string): string {
  return SERVICE_KINDS.find((k) => k.kind === kind)?.label ?? kind
}

export interface PiecePhoto {
  id: string
  piece_id: string | null
  service_note_id: string | null
  folio: string | null
  stage: string
  storage_path: string
  note: string | null
  taken_by: string | null
  taken_at: string
}

export const PHOTO_COLUMNS = 'id, piece_id, service_note_id, folio, stage, storage_path, note, taken_by, taken_at'

/** Remembers who is taking photos on this tablet (single shared login). */
export function getTakenBy(): string {
  if (typeof window === 'undefined') return ''
  try { return window.localStorage.getItem(TAKEN_BY_KEY) ?? '' } catch { return '' }
}
export function setTakenBy(name: string) {
  try { window.localStorage.setItem(TAKEN_BY_KEY, name.trim()) } catch { /* private mode */ }
}

/** Target size keeping the aspect ratio, never upscaling. */
export function fitWithin(width: number, height: number, maxSide = PHOTO_MAX_SIDE): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= maxSide || longest === 0) return { width, height }
  const k = maxSide / longest
  return { width: Math.round(width * k), height: Math.round(height * k) }
}

/** Storage key for a new photo: <business>/<AAAA-MM>/<uuid>.jpg */
export function photoPath(businessId: string, id: string, now = new Date()): string {
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  return `${businessId}/${ym}/${id}.jpg`
}

async function loadBitmap(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      // imageOrientation applies the EXIF rotation of phone photos
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() }
    } catch { /* fall back to <img> (older Safari) */ }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) }
  } catch (e) {
    URL.revokeObjectURL(url)
    throw e
  }
}

/** Resize and re-encode as JPEG in the browser. Drops EXIF (location) on the way. */
export async function compressImage(file: Blob): Promise<{ blob: Blob; width: number; height: number }> {
  const img = await loadBitmap(file)
  try {
    const { width, height } = fitWithin(img.width, img.height)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img.source, 0, 0, width, height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', PHOTO_QUALITY))
    if (!blob) throw new Error('toBlob')
    return { blob, width, height }
  } finally {
    img.close()
  }
}

export interface UploadPhotoInput {
  businessId: string
  file: Blob
  stage: PhotoStage
  pieceId?: string | null
  serviceNoteId?: string | null
  transactionId?: string | null
  clientId?: string | null
  folio?: string | null
  note?: string | null
  takenBy?: string | null
}

/** Compress, upload to Storage and register the photo row. Cleans up the file if the row fails. */
export async function uploadPhoto(supabase: SupabaseClient, input: UploadPhotoInput): Promise<PiecePhoto> {
  const { blob, width, height } = await compressImage(input.file)
  const id = crypto.randomUUID()
  const path = photoPath(input.businessId, id)
  const { error: upErr } = await supabase.storage.from(PHOTO_BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', upsert: false })
  if (upErr) throw upErr
  const { data, error } = await supabase.from('piece_photos').insert({
    id,
    business_id: input.businessId,
    piece_id: input.pieceId ?? null,
    service_note_id: input.serviceNoteId ?? null,
    transaction_id: input.transactionId ?? null,
    client_id: input.clientId ?? null,
    folio: input.folio ?? null,
    stage: input.stage,
    storage_path: path,
    width,
    height,
    size_bytes: blob.size,
    note: input.note?.trim() || null,
    taken_by: input.takenBy?.trim() || null,
  }).select(PHOTO_COLUMNS).single()
  if (error || !data) {
    await supabase.storage.from(PHOTO_BUCKET).remove([path]).catch(() => {})
    throw error ?? new Error('insert')
  }
  return data as PiecePhoto
}

export async function deletePhoto(supabase: SupabaseClient, photo: Pick<PiecePhoto, 'id' | 'storage_path'>) {
  const { error } = await supabase.from('piece_photos').delete().eq('id', photo.id)
  if (error) throw error
  await supabase.storage.from(PHOTO_BUCKET).remove([photo.storage_path]).catch(() => {})
}

/** Signed URLs (1 h) for a list of storage paths, keyed by path. */
export async function signedUrls(supabase: SupabaseClient, paths: string[]): Promise<Record<string, string>> {
  const unique = Array.from(new Set(paths.filter(Boolean)))
  if (unique.length === 0) return {}
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(unique, SIGNED_URL_SECONDS)
  if (error || !data) return {}
  const out: Record<string, string> = {}
  for (const d of data) if (d.path && d.signedUrl) out[d.path] = d.signedUrl
  return out
}
