/**
 * Who a section of the User's guide is for: everyone, one of the board roles, or hall checkers (any
 * board member on duty). Sections for the website maintainer alone are on their own tab.
 */
export const AUDIENCES = [
  { label: 'Everyone', value: 'everyone' },
  { label: 'Editors', value: 'editor' },
  { label: 'Schedulers', value: 'scheduler' },
  { label: 'Treasurer', value: 'treasurer' },
  { label: 'Hall checkers', value: 'checker' },
  { label: 'Admins', value: 'admin' },
  { label: 'Website maintainer', value: 'maintainer' },
] as const

export type Audience = (typeof AUDIENCES)[number]['value']
