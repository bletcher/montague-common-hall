import {
  type JSXConvertersFunction,
  LinkJSXConverter,
  RichText as PayloadRichText,
} from '@payloadcms/richtext-lexical/react'
import type { ComponentProps } from 'react'

import { slugify } from '@/fields/slug'
import { siteHref } from '@/lib/siteLinks'
import type { Media } from '@/payload-types'
import { isMapUrl, MapLink } from './MapLink'
import { MediaImage } from './Media'
import { PdfEmbed } from './PdfEmbed'

type TextNode = { text?: string; children?: TextNode[] }
const plainText = (nodes: TextNode[] = []): string =>
  nodes.map((n) => n.text ?? plainText(n.children)).join('')

type LinkedDoc = { relationTo?: string; value?: number | { slug?: string | null } | null }

/**
 * Where a link to one of the site's own pages goes ("Internal link" in the editor). Without
 * this, Payload links them to "#", which only reloads the page the link is on.
 */
export function internalHref(doc?: LinkedDoc | null): string {
  const slug = typeof doc?.value === 'object' ? doc.value?.slug : null
  if (!slug) return '#'
  if (doc?.relationTo === 'news') return `/news/${slug}`
  if (doc?.relationTo === 'pages') return slug === 'home' ? '/' : `/${slug}`
  return '#'
}

const links = LinkJSXConverter({
  internalDocToHref: ({ linkNode }) => internalHref(linkNode.fields.doc as LinkedDoc),
})

const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  ...links,
  // Headings get an id from their text, so a heading "Parking" can be linked as #parking.
  heading: ({ node, nodesToJSX }) => {
    const Tag = (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(node.tag) ? node.tag : 'h2') as 'h2'
    return <Tag id={slugify(plainText(node.children as TextNode[])) || undefined}>{nodesToJSX({ nodes: node.children })}</Tag>
  },
  // Google Maps links show a small map of the hall.
  link: (args) => {
    if (isMapUrl(args.node.fields.url)) {
      return <MapLink href={args.node.fields.url!}>{args.nodesToJSX({ nodes: args.node.children })}</MapLink>
    }
    // A link pasted from the test address stays on this site.
    const fields = { ...args.node.fields }
    if (fields.url) fields.url = siteHref(fields.url)
    return typeof links.link === 'function'
      ? links.link({ ...args, node: { ...args.node, fields } })
      : null
  },
  // PDFs added to page text show on the page, not as a bare filename link.
  upload: (args) => {
    const doc = args.node.value as Media | number
    if (typeof doc === 'object' && doc.mimeType === 'application/pdf' && doc.url) {
      return <PdfEmbed url={doc.url} title={doc.alt || doc.filename || 'PDF'} />
    }
    if (typeof doc === 'object' && doc.mimeType?.startsWith('image/')) return <MediaImage media={doc} />
    const fallback = defaultConverters.upload
    return typeof fallback === 'function' ? fallback(args) : null
  },
})

/** Payload's rich text renderer with the site's converters. */
export function RichText(props: Omit<ComponentProps<typeof PayloadRichText>, 'converters'>) {
  return <PayloadRichText {...props} converters={converters} />
}
