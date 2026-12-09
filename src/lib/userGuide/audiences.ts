/** Who a section of the User's guide is for: everyone, or one of the board roles. */
export const AUDIENCES = [
  { label: 'Everyone', value: 'everyone' },
  { label: 'Editors', value: 'editor' },
  { label: 'Schedulers', value: 'scheduler' },
  { label: 'Treasurer', value: 'treasurer' },
  { label: 'Hall checkers', value: 'checker' },
  { label: 'Admins', value: 'admin' },
] as const

export type Audience = (typeof AUDIENCES)[number]['value']
