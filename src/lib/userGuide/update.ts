import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import type { Payload, PayloadRequest } from 'payload'

import type { GuideSection } from './sections'

type StoredSection = {
  id?: string | null
  key?: string | null
  title: string
  audience?: string[] | null
  body?: unknown
}

/**
 * Adds or replaces sections of the User's guide, matched by key, for use in migrations when the
 * website changes. A section with a new key goes after the section named in `after` (or at the
 * end). The board's other sections, and their order, are left as they are.
 */
export async function updateGuideSections(
  payload: Payload,
  sections: (GuideSection & { after?: string })[],
  req?: Partial<PayloadRequest>,
) {
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  const guide = (await payload.findGlobal({
    slug: 'user-guide',
    depth: 0,
    overrideAccess: true,
    req,
  })) as { sections?: StoredSection[] | null }
  const stored: StoredSection[] = [...(guide.sections ?? [])]

  for (const s of sections) {
    const section: StoredSection = {
      key: s.key,
      title: s.title,
      audience: s.audience,
      body: convertMarkdownToLexical({ editorConfig, markdown: s.markdown }),
    }
    const at = stored.findIndex((x) => x.key === s.key)
    if (at >= 0) {
      stored[at] = { ...section, id: stored[at].id }
    } else {
      const after = s.after ? stored.findIndex((x) => x.key === s.after) : -1
      stored.splice(after >= 0 ? after + 1 : stored.length, 0, section)
    }
  }

  await payload.updateGlobal({
    slug: 'user-guide',
    data: { sections: stored } as never,
    overrideAccess: true,
    req,
  })
}
