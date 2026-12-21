/**
 * The renter's checklist, filled in online after the event instead of on paper. The items are
 * edited under Rental rates & FAQ → Checklist; these are the starting ones, from the 2027 paper
 * checklist, and stand in if that list is ever emptied. Pure, so it can be tested.
 */
import { KEY_RETURN, type Access } from './rentalWorkflow'

export const DEFAULT_CHECKLIST: string[] = [
  'Floors: Dry mop the main hall floor before and after your event, and vacuum the mop itself. Sweep and vacuum the entryway and cloakroom. Use the Bona mop to clean up any tracked-in mud. Sweep the dining hall and kitchen floors if used. Cleaning equipment is in the upstairs utility closet.',
  'Restore the space: Return furniture to where you found it. Close piano lids. Remove decorations, tape, signs, and personal belongings.',
  'Trash and recycling: Take all trash and recyclables with you, including food waste and bathroom trash. Replacement bags are in the utility closet and on the kitchen counter.',
  'Kitchen: Wash and put away dishes and utensils. Wipe down counters, tables, and sinks. Empty the teakettle, discard coffee and grounds, clean carafes, unplug coffeemakers, and turn off the oven and burners.',
  'Bathrooms: Leave toilets and sinks clean. Make sure toilets are flushed and not running.',
  'Water heater: Turn off the water heater behind the door in the bathroom next to the kitchen.',
  'Dehumidifier: Leave basement interior doors open for air circulation. Report any problems with the dehumidifier below.',
  'Lights, doors, and windows: Turn off all lights, including those in the bathrooms, kitchen, and furnace room. Close all exterior doors and windows securely.',
  'Front door: Lock the front door by using the Allen key hanging beside the door to loosen the screw holding the crash bar down. Make sure both top and bottom locks engage.',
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
export function checklistItems(
  edited: { text?: string | null }[] | null | undefined,
  access: Access,
) {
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
