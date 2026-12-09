/** Choices shared by the rental form (browser) and the Rental inquiries collection (admin). */

export const eventTypes = [
  { label: 'Private party or celebration', value: 'private-party' },
  { label: 'Wedding or reception', value: 'wedding' },
  { label: 'Concert or performance', value: 'performance' },
  { label: 'Dance', value: 'dance' },
  { label: 'Class or workshop', value: 'class' },
  { label: 'Meeting', value: 'meeting' },
  { label: 'Recurring use (weekly, monthly)', value: 'recurring' },
  { label: 'Other', value: 'other' },
]

export const spaces = [
  { label: 'Main hall (stage and piano)', value: 'main-hall' },
  { label: 'Cloakroom only', value: 'cloakroom' },
  { label: 'Kitchen and dining hall', value: 'kitchen' },
]

/** The longest event title the Rent the Hall form takes. */
export const EVENT_TITLE_MAX = 100
