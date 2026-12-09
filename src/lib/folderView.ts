import type { Payload, PayloadRequest } from 'payload'

/** Payload keeps each board member's choice of list or folders for a collection here. */
const KEY = 'collection-media'

/**
 * Photos & files opens in its folders (Images, Files and the folders inside them) rather than
 * one long list. Payload remembers each board member's choice of view; this sets folders for
 * anyone who hasn't chosen yet, and leaves an explicit choice alone. Never stops a sign-in.
 */
export async function preferFolderView(
  payload: Payload,
  userId: number,
  req?: Partial<PayloadRequest>,
): Promise<void> {
  try {
    const { docs } = await payload.find({
      collection: 'payload-preferences',
      where: {
        and: [
          { key: { equals: KEY } },
          { 'user.relationTo': { equals: 'users' } },
          { 'user.value': { equals: userId } },
        ],
      },
      depth: 0,
      limit: 1,
      overrideAccess: true,
      req,
    })
    const pref = docs[0]
    const value =
      pref?.value && typeof pref.value === 'object' && !Array.isArray(pref.value)
        ? (pref.value as Record<string, unknown>)
        : {}
    if (value.listViewType) return
    // Written to the database directly, as Payload writes preferences itself: the collection's
    // validation would refuse the user link outside a signed-in request. (The database upsert
    // can't be used: with a where on the user link, it doesn't create a missing row.)
    const data = {
      key: KEY,
      user: { relationTo: 'users', value: userId },
      value: { ...value, listViewType: 'folders' },
    }
    if (pref) {
      await payload.db.updateOne({ collection: 'payload-preferences', id: pref.id, data, req })
    } else {
      await payload.db.create({ collection: 'payload-preferences', data, req })
    }
  } catch (err) {
    payload.logger.warn({ err, msg: 'Could not set the Photos & files folder view' })
  }
}
