import type { Access, CollectionConfig, PayloadRequest } from 'payload'

import { hasRole, isAdminField, isLoggedIn } from '../access'

export const SUGGESTION_STATUSES = [
  { label: 'Open', value: 'open' },
  { label: 'On the to-do list', value: 'todo' },
  { label: 'Done', value: 'done' },
  { label: 'Not doing', value: 'declined' },
]

/** Admins, and whoever made the suggestion. */
const adminOrSuggester: Access = ({ req }) => {
  if (!req.user) return false
  if (hasRole(req.user, 'admin')) return true
  return { suggestedBy: { equals: req.user.id } }
}

/** Changes made by the website itself (a to-do added or ticked, a comment), not by a person. */
export const INTERNAL = { suggestionInternal: true }
const isInternal = (req: PayloadRequest) => Boolean(req.context?.suggestionInternal)

const idOf = (v: unknown) =>
  v && typeof v === 'object' && 'id' in v ? (v as { id: number }).id : ((v as number | null) ?? null)

/**
 * Board members' suggestions for changing the website, with a discussion under each. Anyone signed
 * in can suggest and comment; the suggester and admins can change the wording; only admins set the
 * status. "On the to-do list" adds a to-do that links back here, and ticking that to-do off marks
 * the suggestion done.
 */
export const Suggestions: CollectionConfig = {
  slug: 'suggestions',
  labels: { singular: 'Suggestion', plural: 'Suggestions' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'where', 'suggestedBy', 'status', 'commentCount', 'createdAt'],
    group: 'Board',
    description:
      'Ideas for changing the website, from any board member. Open one to discuss it. Admins move them to the to-do list.',
    listSearchableFields: ['title', 'where', 'details'],
  },
  defaultSort: '-createdAt',
  access: {
    read: isLoggedIn,
    create: isLoggedIn,
    update: adminOrSuggester,
    delete: adminOrSuggester,
  },
  fields: [
    { name: 'title', label: 'Suggestion', type: 'text', required: true, admin: { placeholder: 'In a few words' } },
    {
      name: 'where',
      label: 'Where on the site',
      type: 'text',
      admin: { placeholder: 'A page’s name or address, e.g. Rentals, or /calendar' },
    },
    {
      name: 'details',
      type: 'textarea',
      admin: { description: 'What you saw, and what you’d like instead.' },
    },
    {
      name: 'discussion',
      type: 'ui',
      admin: { components: { Field: '/components/admin/Suggestions#SuggestionDiscussion' } },
    },
    {
      name: 'status',
      type: 'select',
      options: SUGGESTION_STATUSES,
      defaultValue: 'open',
      required: true,
      access: { update: isAdminField },
      admin: {
        position: 'sidebar',
        description:
          'Admins only. On the to-do list adds a to-do, once you save; ticking it off marks this Done.',
      },
    },
    {
      name: 'suggestedBy',
      label: 'Suggested by',
      type: 'relationship',
      relationTo: 'users',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'task',
      label: 'To-do',
      type: 'relationship',
      relationTo: 'tasks',
      admin: { readOnly: true, position: 'sidebar' },
    },
    {
      name: 'commentCount',
      label: 'Comments',
      type: 'number',
      defaultValue: 0,
      admin: { readOnly: true, condition: () => false },
    },
  ],
  hooks: {
    beforeChange: [
      ({ data, originalDoc, operation, req }) => {
        if (isInternal(req)) return data
        if (operation === 'create') {
          data.suggestedBy = req.user?.collection === 'users' ? req.user.id : null
          data.task = null
          data.commentCount = 0
          if (!hasRole(req.user, 'admin')) data.status = 'open'
        } else {
          // Set only by the website: a page opened earlier mustn't undo them when it's saved.
          data.suggestedBy = idOf(originalDoc?.suggestedBy)
          data.task = idOf(originalDoc?.task)
          data.commentCount = originalDoc?.commentCount ?? 0
        }
        return data
      },
    ],
    afterChange: [
      // On the to-do list: add the to-do, once.
      async ({ doc, req }): Promise<Record<string, unknown>> => {
        if (isInternal(req) || doc.status !== 'todo' || doc.task) return doc
        const suggester = idOf(doc.suggestedBy)
        const by: { name?: string | null } | null = suggester
          ? await req.payload.findByID({
              collection: 'users',
              id: suggester,
              depth: 0,
              overrideAccess: true,
              req,
              disableErrors: true,
            })
          : null
        const task = await req.payload.create({
          collection: 'tasks',
          data: {
            title: doc.title,
            suggestion: doc.id,
            notes: [by?.name && `Suggested by ${by.name}.`, doc.where && `Where: ${doc.where}`, doc.details]
              .filter(Boolean)
              .join('\n\n'),
          },
          overrideAccess: true,
          req,
        })
        await req.payload.update({
          collection: 'suggestions',
          id: doc.id,
          data: { task: task.id },
          overrideAccess: true,
          context: INTERNAL,
          req,
        })
        return { ...doc, task: task.id }
      },
    ],
    beforeDelete: [
      // Its discussion goes with it.
      async ({ id, req }) => {
        await req.payload.delete({
          collection: 'suggestion-comments',
          where: { suggestion: { equals: id } },
          overrideAccess: true,
          context: { suggestionDeleting: true },
          req,
        })
      },
    ],
  },
}
