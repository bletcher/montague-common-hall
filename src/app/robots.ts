import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://montaguecommonhall.org').replace(
  /\/$/,
  '',
)

/**
 * Lets search engines index the public site, but not the admin panel, the API or renters' private checklist pages. The test address
 * (*.workers.dev) asks not to be indexed at all, so search results only show the real domain.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get('host') ?? ''
  if (host.endsWith('.workers.dev')) {
    return { rules: { userAgent: '*', disallow: '/' } }
  }
  return {
    // Uploaded photos and PDFs (the rental agreement) live under /api/media/ and stay indexable.
    rules: { userAgent: '*', allow: ['/', '/api/media/'], disallow: ['/admin', '/api/', '/checklist/'] },
    sitemap: `${base}/sitemap.xml`,
  }
}
