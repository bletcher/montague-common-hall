import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PageIntro } from '@/components/PageIntro'
import { getPage, pageMetadata } from '@/lib/pages'
import { UNLISTED_PAGES } from '@/lib/system-pages'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const metadata = await pageMetadata(slug)
  return UNLISTED_PAGES.includes(slug) ? { ...metadata, robots: { index: false } } : metadata
}

export default async function Page({ params }: Props) {
  const page = await getPage((await params).slug)
  if (!page) notFound()

  return (
    <article className="section">
      <PageIntro page={page} fallbackTitle={page.title} />
    </article>
  )
}
