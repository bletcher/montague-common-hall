import { photoSources } from '@/lib/photos'
import type { Media } from '@/payload-types'
import { PdfEmbed } from './PdfEmbed'

type Props = {
  media?: number | Media | null
  fallback?: { src: string; alt: string }
  className?: string
  priority?: boolean
  /** Show a PDF on the page. Without this, PDFs are left out (e.g. in small thumbnails). */
  embedPdf?: boolean
  /** How wide the photo is shown, as in the HTML sizes attribute, so browsers pick the right file. */
  sizes?: string
}

/** Shows an uploaded photo, or a built-in photo when nothing has been uploaded yet. */
export function MediaImage({ media, fallback, className, priority, embedPdf, sizes }: Props) {
  const doc = typeof media === 'object' && media ? media : null
  if (doc?.mimeType === 'application/pdf') {
    return embedPdf && doc.url ? <PdfEmbed url={doc.url} title={doc.alt || doc.filename || 'PDF'} /> : null
  }
  const photo = doc ? photoSources(doc) : null
  const src = photo?.src ?? fallback?.src
  if (!src) return null
  return (
    // Plain <img>: src/lib/photos.ts picks the sizes, not Next's image optimizer.
    <img
      src={src}
      srcSet={photo?.srcSet}
      sizes={photo?.srcSet ? (sizes ?? '(min-width: 1140px) 1100px, 100vw') : undefined}
      alt={doc?.alt ?? fallback?.alt ?? ''}
      width={doc?.width ?? undefined}
      height={doc?.height ?? undefined}
      className={className}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
    />
  )
}
