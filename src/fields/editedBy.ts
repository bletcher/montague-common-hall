import type { Field } from 'payload'

/**
 * Who saved this version. Set on every save from the signed-in board member, so it is kept with
 * each version and shown in the Versions list. Changes made by the website itself (such as User's
 * guide updates when the site changes) have nobody here.
 */
export const editedByField: Field = {
  name: 'editedBy',
  label: 'Last changed by',
  type: 'relationship',
  relationTo: 'users',
  // Only board members see who made a change; the public website never needs it.
  access: { read: ({ req }) => Boolean(req.user) },
  admin: { position: 'sidebar', readOnly: true },
  hooks: {
    beforeChange: [({ req }) => req.user?.id ?? null],
  },
}

/** The Versions list with a "Changed by" column, for documents that keep versions. */
export const versionsWithAuthor = {
  versions: { Component: '/components/admin/VersionsWithAuthor#VersionsWithAuthor' },
}
