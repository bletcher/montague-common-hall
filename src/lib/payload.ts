import { getPayload } from 'payload'

import config from '@payload-config'

export const getClient = () => getPayload({ config })

/**
 * The public site settings. Read as a visitor (overrideAccess: false), so fields only board
 * members may see, like the lock box combination, are left out and can never reach a page.
 */
export const getSettings = async () =>
  (await getClient()).findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: false })
