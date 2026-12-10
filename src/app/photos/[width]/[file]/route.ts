import { getCloudflareContext } from '@opennextjs/cloudflare'

import { PHOTO_WIDTHS, RESIZABLE } from '@/lib/photos'

/** The most Cloudflare Images takes in one go. */
const MAX_BYTES = 20 * 1024 * 1024

/**
 * An uploaded photo at one of a few widths (src/lib/photos.ts). Each is made once by Cloudflare
 * Images (free up to 5,000 a month) and kept in the photo storage under sized/. If that can't be
 * done, the visitor gets the photo as uploaded.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ width: string; file: string }> },
) {
  const { width: w, file } = await params
  const width = PHOTO_WIDTHS.find((n) => String(n) === w)
  let name = file
  try {
    name = decodeURIComponent(file)
  } catch {
    // Not encoded: use it as it is.
  }
  if (!width || name.includes('/')) return new Response('Not found', { status: 404 })

  const asUploaded = () =>
    new Response(null, {
      status: 302,
      headers: {
        Location: `/api/media/file/${encodeURIComponent(name)}`,
        'Cache-Control': 'no-store',
      },
    })

  try {
    const { R2, IMAGES } = (await getCloudflareContext({ async: true })).env
    const photo = await R2.head(name)
    if (!photo) return new Response('Not found', { status: 404 })
    if (!RESIZABLE.includes(photo.httpMetadata?.contentType ?? '')) return asUploaded()

    const headers = {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
    }
    // The etag is the photo's fingerprint, so a replaced photo gets new sizes.
    const key = `sized/${width}/${photo.etag}.webp`
    const kept = await R2.get(key)
    if (kept) return new Response(await kept.arrayBuffer(), { headers })

    if (!IMAGES || photo.size > MAX_BYTES) return asUploaded()
    const original = await R2.get(name)
    if (!original) return new Response('Not found', { status: 404 })
    const result = await IMAGES.input(original.body)
      .transform({ width, fit: 'scale-down' })
      .output({ format: 'image/webp', quality: 75 })
    const made = result.response()
    if (!made.ok) throw new Error(`Cloudflare Images answered ${made.status}`)
    const bytes = await made.arrayBuffer()
    await R2.put(key, bytes, { httpMetadata: { contentType: 'image/webp' } })
    return new Response(bytes, { headers })
  } catch (err) {
    console.error('Could not resize a photo', err instanceof Error ? err.message : err)
    return asUploaded()
  }
}
