/** The tick-box roles a board member can have (what each may do is in src/access.ts). */
export const boardRoles = [
  {
    name: 'roleAdmin',
    label: 'Admin',
    description: 'Everything, including settings, rates and board members.',
  },
  {
    name: 'roleEditor',
    label: 'Editor',
    description:
      'Website content: pages, news, the home page, photos, messages and the newsletter list.',
  },
  {
    name: 'roleScheduler',
    label: 'Scheduler',
    description:
      'Rental requests: gets the email alerts, and approves or declines. Ticking or unticking this adds a to-do to change the Schedulers group in Google Workspace too.',
  },
  {
    name: 'roleTreasurer',
    label: 'Treasurer',
    description:
      'Rental money: records rent and deposit checks and settles deposits on rentals, and sees the income summary on the dashboard.',
  },
] as const

export type RoleName = (typeof boardRoles)[number]['name']

/** "Admin, Scheduler, Hall checker", for the Board members list. */
export const rolesText = (
  member: Partial<Record<string, unknown>> | null | undefined,
  onDuty: boolean,
) =>
  [
    ...boardRoles.filter((r) => member?.[r.name]).map((r) => r.label),
    ...(onDuty ? ['Hall checker'] : []),
  ].join(', ') || 'None'

export const ROLES_HELP =
  'Tick any that apply. With none ticked, a board member can still see everything, use the to-do list and add notes to rental requests. Hall checkers aren’t ticked here: choose them under Board → Hall checker duty.'
