import { Gutter, SetDocumentStepNav } from '@payloadcms/ui'
import Link from 'next/link'
import type { DocumentViewServerProps, TypeWithVersion } from 'payload'

type Saved = { editedBy?: number | string | { id: number | string; name?: string } | null } & {
  _status?: 'draft' | 'published' | null
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })

/**
 * The Versions tab of a page, news post or the User's guide: every saved version, newest first,
 * with who saved it. Click a date to see what changed in that version and to restore it.
 */
export async function VersionsWithAuthor(props: DocumentViewServerProps) {
  const {
    initPageResult: { collectionConfig, globalConfig, docID, req },
  } = props
  const slug = collectionConfig?.slug ?? globalConfig?.slug ?? ''
  const drafts = Boolean((collectionConfig ?? globalConfig)?.versions?.drafts)
  const query = { depth: 1, limit: 100, sort: '-updatedAt', overrideAccess: false, req } as const

  const result = collectionConfig
    ? await req.payload.findVersions({
        ...query,
        collection: collectionConfig.slug as 'pages',
        where: { parent: { equals: docID } },
      })
    : await req.payload.findGlobalVersions({ ...query, slug: slug as 'user-guide' })
  const versions = result.docs as unknown as TypeWithVersion<Saved>[]

  const base = collectionConfig
    ? `/admin/collections/${slug}/${docID}/versions`
    : `/admin/globals/${slug}/versions`
  const title =
    (collectionConfig?.admin?.useAsTitle &&
      String((props.doc as Record<string, unknown>)?.[collectionConfig.admin.useAsTitle] ?? '')) ||
    (typeof globalConfig?.label === 'string' ? globalConfig.label : slug)
  const plural =
    typeof collectionConfig?.labels?.plural === 'string' ? collectionConfig.labels.plural : title

  return (
    <>
      <SetDocumentStepNav
        collectionSlug={collectionConfig?.slug}
        globalSlug={globalConfig?.slug}
        id={docID}
        pluralLabel={plural}
        useAsTitle={collectionConfig?.admin?.useAsTitle || globalConfig?.slug}
        view="Versions"
      />
      <main className="versions mch-versions">
        <Gutter>
          <p className="mch-versions__intro">
            Every saved version of <strong>{title}</strong>, newest first. Click a date to see what
            changed and, if needed, restore it.
          </p>
          {versions.length === 0 ? (
            <p>No versions yet.</p>
          ) : (
            <div className="table">
              <table cellPadding={0} cellSpacing={0}>
                <thead>
                  <tr>
                    <th>Saved</th>
                    <th>Changed by</th>
                    {drafts && <th>Status</th>}
                  </tr>
                </thead>
                <tbody>
                  {versions.map((v, i) => {
                    const by = v.version?.editedBy
                    const name =
                      by && typeof by === 'object'
                        ? by.name || 'A board member'
                        : by
                          ? 'A board member'
                          : null
                    const status = v.version?._status
                    return (
                      <tr key={String(v.id)}>
                        <td>
                          <Link href={`${base}/${v.id}`}>{when(String(v.updatedAt))}</Link>
                          {i === 0 && <span className="mch-versions__tag">Latest</span>}
                        </td>
                        <td>{name ?? <span className="mch-versions__none">Not recorded</span>}</td>
                        {drafts && <td>{status === 'published' ? 'Published' : 'Draft'}</td>}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="mch-versions__note">
            “Not recorded” means the version was saved before December 2026, when the site began
            keeping who made each change, that the website updated it by itself, or that the person
            who saved it is no longer a board member here.
          </p>
        </Gutter>
      </main>
    </>
  )
}
