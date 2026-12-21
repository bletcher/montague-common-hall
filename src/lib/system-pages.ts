/**
 * Pages that the site's menu and features depend on. Board members can edit their words and
 * photos, but not delete them or change their web address.
 */
export const SYSTEM_PAGES: Record<string, string> = {
  about: 'About the Hall',
  rent: 'Rent the Hall',
  'request-a-date': 'Request a date',
  calendar: 'Calendar',
  donate: 'Donate',
  directions: 'Directions',
  contact: 'Contact',
  'get-involved': 'Get Involved',
  privacy: 'Privacy',
  'rental-thank-you': 'Thank you for your rental payment',
}

/** Pages that are only for people sent there (Zeffy sends renters to the thank-you page after paying), so search engines are asked to leave them out. */
export const UNLISTED_PAGES = ['rental-thank-you']
