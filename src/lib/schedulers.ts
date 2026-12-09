import type { Payload } from 'payload'

/**
 * Who hears about rentals: board members ticked as Scheduler, or, with none ticked, the site's
 * notification address. Server only.
 */
export async function schedulerEmails(payload: Payload): Promise<string[]> {
  const { docs } = await payload.find({
    collection: 'users',
    where: { roleScheduler: { equals: true } },
    limit: 20,
    depth: 0,
    overrideAccess: true,
  })
  const schedulers = docs.map((u) => u.email).filter(Boolean)
  if (schedulers.length > 0) return schedulers
  const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true })
  return settings.notificationEmail ? [settings.notificationEmail] : []
}
