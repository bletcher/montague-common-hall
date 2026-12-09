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
    description: 'Rental requests: gets the email alerts, and approves or declines.',
  },
  {
    name: 'roleTreasurer',
    label: 'Treasurer',
    description:
      'Rental money: records rent and deposit checks and settles deposits on rentals, and sees the income summary on the dashboard.',
  },
] as const

export type RoleName = (typeof boardRoles)[number]['name']

export const ROLES_HELP =
  'Tick any that apply. With none ticked, a board member can still see everything, use the to-do list and add notes to rental requests.'
