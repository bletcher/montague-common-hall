import { APIError, type Access, type CollectionConfig, type PayloadRequest } from 'payload'

import { hasRole, isLoggedIn } from '../access'
import { INTERNAL } from './Suggestions'

/** Admins, and whoever wrote the comment. */
const adminOrAuthor: Access = ({ req }) => {
  if (!req.user) return false
  if (hasRole(req.user, 'admin')) return true
  return { author: { equals: req.user.id } }
}

const idOf = (v: unknown) =>
  v && typeof v === 'object' && 'id' in v ? (v as { id: number }).id : ((v as number | null) ?? null)

/** Keeps the suggestion's comment count (shown in the Suggestions list) up to date. */
async function recount(req: PayloadRequest, suggestion: number | null) {
  if (!suggestion) return
  const { totalDocs } = await req.payload.count({
    collection: 'suggestion-comments',
    where: { suggestion: { equals: suggestion } },
    overrideAccess: true,
    req,
  })
  await req.payload.update({
    collection: 'suggestions',
    id: suggestion,
    data: { commentCount: totalDocs },
    overrideAccess: true,
    context: INTERNAL,
    req,
  })
}

/**
 * The discussion under each suggestion. Comments are added and shown on the suggestion's own page
 * (src/components/admin/Suggestions.tsx) and saved straight away, so two people commenting at once
 * can't undo each other. They can't be edited; the author or an admin can delete one.
 */
export const SuggestionComments: CollectionConfig = {
  slug: 'suggestion-comments',
  labels: { singular: 'Comment', plural: 'Comments' },
  admin: { hidden: true },
  defaultSort: 'createdAt',
  access: {
    read: isLoggedIn,
    create: isLoggedIn,
    update: () => false,
    delete: adminOrAuthor,
  },
  fields: [
    { name: 'suggestion', type: 'relationship', relationTo: 'suggestions', index: true },
    { name: 'author', type: 'relationship', relationTo: 'users' },
    { name: 'text', type: 'textarea', required: true },
  ],
  hooks: {
    beforeChange: [
      ({ data, operation, req }) => {
        if (operation === 'create') {
          if (!data.suggestion) throw new APIError('A comment needs a suggestion.', 400)
          data.author = req.user?.collection === 'users' ? req.user.id : null
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, operation, req }) => {
        if (operation === 'create') await recount(req, idOf(doc.suggestion))
        return doc
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        // When the whole suggestion is being deleted, there's nothing left to count.
        if (!req.context?.suggestionDeleting) await recount(req, idOf(doc.suggestion))
      },
    ],
  },
}
