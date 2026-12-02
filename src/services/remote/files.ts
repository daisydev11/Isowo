/**
 * Private file storage: logos, product images and expense receipts.
 * Objects live at `<business_id>/<name>` in the buckets from migration 0012 and
 * are shown through signed URLs. The forms still hand over a data URL when the
 * user picks a file; this module uploads it and stores the path instead.
 */
import type { ID } from '@/types'
import { ServiceError } from '../errors'
import { db, toServiceError } from './core'

export type Bucket = 'logos' | 'product-images' | 'receipts'

const IMAGES = ['image/png', 'image/jpeg', 'image/webp']
/** Mirrors the bucket limits in 0012_storage.sql, so the user hears about it before the upload starts. */
export const FILE_RULES: Record<Bucket, { maxBytes: number; types: string[]; label: string }> = {
  logos: { maxBytes: 2 * 1024 * 1024, types: IMAGES, label: 'PNG, JPG or WebP image up to 2 MB' },
  'product-images': { maxBytes: 5 * 1024 * 1024, types: IMAGES, label: 'PNG, JPG or WebP image up to 5 MB' },
  receipts: { maxBytes: 10 * 1024 * 1024, types: [...IMAGES, 'application/pdf'], label: 'PNG, JPG, WebP or PDF up to 10 MB' },
}
const EXTENSIONS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'application/pdf': 'pdf' }

const SIGNED_FOR_SECONDS = 60 * 60
/** Hand out a cached URL only while it has a comfortable ten minutes left. */
const REFRESH_MARGIN_MS = 10 * 60 * 1000

const cache = new Map<string, { url: string; expires: number }>()
const pathByUrl = new Map<string, string>()
const key = (bucket: Bucket, path: string) => `${bucket}/${path}`

function remember(bucket: Bucket, path: string, url: string): string {
  cache.set(key(bucket, path), { url, expires: Date.now() + SIGNED_FOR_SECONDS * 1000 })
  pathByUrl.set(url, path)
  return url
}

/** Signed URLs for many paths in one request. Paths that fail are left out. */
export async function signedUrls(bucket: Bucket, paths: (string | null | undefined)[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  const wanted = Array.from(new Set(paths.filter((p): p is string => Boolean(p))))
  const missing: string[] = []
  for (const path of wanted) {
    const hit = cache.get(key(bucket, path))
    if (hit && hit.expires - Date.now() > REFRESH_MARGIN_MS) out.set(path, hit.url)
    else missing.push(path)
  }
  if (missing.length > 0) {
    const { data } = await db().storage.from(bucket).createSignedUrls(missing, SIGNED_FOR_SECONDS)
    for (const item of data ?? []) if (item.path && item.signedUrl && !item.error) out.set(item.path, remember(bucket, item.path, item.signedUrl))
  }
  return out
}

export async function signedUrl(bucket: Bucket, path: string | null | undefined): Promise<string | undefined> {
  if (!path) return undefined
  return (await signedUrls(bucket, [path])).get(path)
}

/** Decodes a data URL and checks it against the bucket's rules. */
export function parseDataUrl(bucket: Bucket, dataUrl: string): { blob: Blob; type: string; extension: string } {
  const rule = FILE_RULES[bucket]
  const match = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(dataUrl)
  if (!match) throw new ServiceError('We could not read that file. Try another one.', 'invalid')
  const type = match[1].toLowerCase()
  if (!rule.types.includes(type)) throw new ServiceError(`That kind of file is not accepted here. Use a ${rule.label}.`, 'invalid')
  let bytes: Uint8Array
  try {
    const binary = match[2] ? atob(match[3]) : decodeURIComponent(match[3])
    bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  } catch {
    throw new ServiceError('We could not read that file. Try another one.', 'invalid')
  }
  if (bytes.byteLength > rule.maxBytes) throw new ServiceError(`That file is too large. Use a ${rule.label}.`, 'invalid')
  return { blob: new Blob([bytes.buffer as ArrayBuffer], { type }), type, extension: EXTENSIONS[type] ?? 'bin' }
}

async function remove(bucket: Bucket, path: string): Promise<void> {
  cache.delete(key(bucket, path))
  // A failed clean-up must not fail the save: the record no longer points at the file.
  await db().storage.from(bucket).remove([path]).catch(() => undefined)
}

/**
 * Works out what a file field should hold after a save.
 *   next is a data URL      upload it, delete the file it replaces, return the new path
 *   next is empty           delete the current file, return null
 *   next is anything else   (a signed URL we handed out) keep the current path
 */
export async function saveFileField(bucket: Bucket, businessId: ID, baseName: string, next: string | null | undefined, currentPath: string | null): Promise<string | null> {
  if (!next) {
    if (currentPath) await remove(bucket, currentPath)
    return null
  }
  if (!next.startsWith('data:')) return pathByUrl.get(next) ?? currentPath
  const { blob, type, extension } = parseDataUrl(bucket, next)
  // A fresh name each time, so a cached signed URL never shows the old picture.
  const path = `${businessId}/${baseName}-${Date.now().toString(36)}.${extension}`
  const { error } = await db().storage.from(bucket).upload(path, blob, { contentType: type, upsert: false })
  if (error) throw toServiceError(error, 'We could not upload that file. Try again.')
  if (currentPath && currentPath !== path) await remove(bucket, currentPath)
  return path
}

export async function deleteFile(bucket: Bucket, path: string | null | undefined): Promise<void> {
  if (path) await remove(bucket, path)
}
