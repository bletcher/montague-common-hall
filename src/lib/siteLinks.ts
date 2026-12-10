/**
 * Links typed or pasted into page text. While the site was at its test address, some were saved
 * with that address in full, which would take visitors off montaguecommonhall.org.
 */
const TEST_SITE = /^https?:\/\/montague-common-hall\.montaguecommonhall\.workers\.dev(?=[/?#]|$)/i

/** A link to the test address as a link within the site ("/rent"); any other link unchanged. */
export function siteHref(url: string): string {
  if (!TEST_SITE.test(url)) return url
  const path = url.replace(TEST_SITE, '')
  return path.startsWith('/') ? path : `/${path}`
}

type Node = {
  type?: string
  text?: string
  url?: string
  fields?: { url?: string; linkType?: string }
  children?: Node[]
}

const textOf = (n: Node): string => n.text ?? (n.children ?? []).map(textOf).join('')
const isLink = (n: Node) => n.type === 'link' || n.type === 'autolink'

/**
 * Repairs the links in saved page text: test addresses become links within the site, a "Donate"
 * link left without an address goes to the Donate page, and links with nothing to click are
 * removed. Returns how many it changed.
 */
export function repairLinks(node: Node): number {
  if (!node.children) return 0
  const kept = node.children.filter((c) => !(isLink(c) && !c.children?.length))
  let changed = node.children.length - kept.length
  if (changed) node.children = kept
  for (const child of kept) {
    const url = child.fields?.url
    if (isLink(child) && child.fields && typeof url === 'string') {
      const unfinished = /^(https?:\/\/)?$/.test(url.trim()) && child.fields.linkType !== 'internal'
      const fixed = unfinished && /donat/i.test(textOf(child)) ? '/donate' : siteHref(url)
      if (fixed !== url) {
        child.fields.url = fixed
        changed++
      }
    }
    changed += repairLinks(child)
  }
  return changed
}
