import type { MetadataRoute } from 'next'

import { getClient } from '@/lib/payload'
import { UNLISTED_PAGES } from '@/lib/system-pages'

// Built on each request from the database, so new pages and news appear without a redeploy.
export const dynamic = 'force-dynamic'

const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://montaguecommonhall.org').replace(
  /\/$/,
  '',
)

/** Every published page and news post. Search engines read this at /sitemap.xml. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const payload = await getClient()
  const published = { _status: { equals: 'published' } } as const
  const [pages, news] = await Promise.all([
    payload.find({
      collection: 'pages',
      where: { ...published, slug: { not_in: UNLISTED_PAGES } },
      limit: 500,
      depth: 0,
      pagination: false,
    }),
    payload.find({
      collection: 'news',
      where: published,
      limit: 1000,
      depth: 0,
      pagination: false,
    }),
  ])

  return [
    { url: `${base}/`, changeFrequency: 'weekly', priority: 1 },
    ...pages.docs.map((p) => ({
      url: `${base}/${p.slug}`,
      lastModified: new Date(p.updatedAt),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
    ...news.docs.map((n) => ({
      url: `${base}/news/${n.slug}`,
      lastModified: new Date(n.updatedAt),
      changeFrequency: 'yearly' as const,
      priority: 0.5,
    })),
  ]
}
