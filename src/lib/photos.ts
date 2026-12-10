import type { Media } from '@/payload-types'

/**
 * Photos are shown at a size that suits the screen rather than as uploaded (some are 5 MB).
 * /photos/<width>/<filename> (src/app/photos) makes each size the first time it's asked for and
 * keeps it. The uploaded photo itself is never changed.
 */
export const PHOTO_WIDTHS = [480, 800, 1200, 1600] as const

/** Kinds of picture that can be resized. Others (drawings, animations) are shown as uploaded. */
export const RESIZABLE = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']

type Photo = Pick<Media, 'filename' | 'mimeType' | 'url' | 'updatedAt' | 'width'>

export function photoSources(doc: Photo): { src?: string; srcSet?: string } {
  if (!doc.filename || !RESIZABLE.includes(doc.mimeType ?? ''))
    return { src: doc.url ?? undefined }
  // The date changes when a photo is replaced, so browsers can keep each address for good.
  const v = Date.parse(doc.updatedAt) || 0
  const at = (w: number) => `/photos/${w}/${encodeURIComponent(doc.filename!)}?v=${v}`
  // No size is ever bigger than the photo, so stop at the first that shows it in full.
  const full = PHOTO_WIDTHS.findIndex((w) => w >= (doc.width ?? Infinity))
  const widths = full === -1 ? PHOTO_WIDTHS : PHOTO_WIDTHS.slice(0, full + 1)
  return {
    src: at(widths[widths.length - 1]),
    srcSet: widths.map((w) => `${at(w)} ${Math.min(w, doc.width ?? w)}w`).join(', '),
  }
}
