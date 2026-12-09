/**
 * The renter's checklist, filled in online after the event instead of on paper. The items are
 * edited under Rental rates & FAQ → Checklist; these are the starting ones, from the 2026 paper
 * checklist, and stand in if that list is ever emptied. Pure, so it can be tested.
 */
import { KEY_RETURN, type Access } from './rentalWorkflow'

export const DEFAULT_CHECKLIST: string[] = [
  'Remove all trash, particularly food garbage and bathroom trash from your event. Replacement bags are in the upstairs utility closet or on the kitchen counter. Please take your recyclables with you as well.',
  'Dry mop the main hall floor before and after your event, then vacuum the mop. The dry mop and vacuum cleaner are in the utility closet. Sweep and vacuum the front hall and cloakroom. If mud got tracked in, wet mop with the Bona mop in the utility closet.',
  'In cooler months, read the heating instructions by the thermostat in the main hall and follow them carefully. Please do not change the heat in the basement.',
  'Turn off the hot water heater (behind the door in the bathroom next to the kitchen). Make sure the oven and all stovetop burners are off, coffeemakers are unplugged, all coffee and grounds are emptied, and carafes are cleaned. Empty and clean any pots or dishes used, and empty the teakettle.',
  'Leave all the doors downstairs open, so the dehumidifier can do its work. Let us know below if anything seems wrong with the dehumidifier.',
  'Bathrooms: make sure the toilets are flushed, clean and not running. Empty the trash. Replacement bags are on the kitchen counter.',
  'Turn off all the lights. Double-check the bathroom, kitchen and furnace room lights. Close and check all doors and windows.',
  'Lock the front door by pulling up on the vertical rod above the push bar. Make sure the top and bottom locks have engaged.',
]

/** The last item, which depends on how the renter got in. */
export const keyItem = (access: Access) =>
  access === 'key' ? KEY_RETURN : 'Put the key back in the lock box and close it.'

export type Answer = 'done' | 'na'
export const ANSWERS: { value: Answer; label: string }[] = [
  { value: 'done', label: 'Done' },
  { value: 'na', label: 'Doesn’t apply' },
]

/** The checklist as the renter sees it: the edited items (or the starting ones), then the key. */
export function checklistItems(edited: { text?: string | null }[] | null | undefined, access: Access) {
  const items = (edited ?? []).map((i) => i.text?.trim()).filter((t): t is string => Boolean(t))
  return [...(items.length ? items : DEFAULT_CHECKLIST), keyItem(access)]
}

/**
 * Whether a rental's checklist can be filled in: from the day of the event, once the rental is
 * confirmed, until it's closed.
 */
export const checklistOpen = (status: string, day: string, today: string) =>
  ['declined', 'closed'].includes(status)
    ? ('closed' as const)
    : !['confirmed', 'after'].includes(status) || !day || today < day
      ? ('early' as const)
      : ('open' as const)
