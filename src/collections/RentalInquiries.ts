import type { CollectionBeforeChangeHook, CollectionConfig, Field, FieldAccess } from 'payload'

import { isAdmin, isLoggedIn, isSchedulerField, isSchedulerOrTreasurerField } from '../access'
import { eventTypes, spaces } from '../lib/options'
import { CHECK_FAILED, checkCalendar } from '../lib/calendarCheck'
import { rentalPrice } from '../lib/rentalPrice'
import type { RentalInquiry } from '../payload-types'

/** Restrict who can change these fields; any board member can still read them and add notes. */
const editableBy = (access: FieldAccess, fields: Field[]): Field[] =>
  fields.map((f) =>
    f.type === 'row'
      ? { ...f, fields: editableBy(access, f.fields) }
      : ({ ...f, access: { ...('access' in f ? f.access : {}), update: access } } as Field),
  )

const dayOnly = { date: { pickerAppearance: 'dayOnly' as const, displayFormat: 'EEE d MMM yyyy' } }

export const rentalStages = [
  { label: 'New', value: 'new' },
  { label: 'Replied', value: 'replied' },
  { label: 'Date held', value: 'held' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'After the event', value: 'after' },
  { label: 'Closed', value: 'closed' },
  { label: 'Declined or withdrawn', value: 'declined' },
]

/**
 * Fills in what the record can work out for itself:
 * - the booking starts as the requested date and times;
 * - the rent and deposit come from the rates (unless a scheduler set the rent by hand);
 * - the first scheduler to move a request on from New is recorded as handling it;
 * - agreement, rent check and deposit check all in → Confirmed;
 * - key and checklist back and the deposit settled → Closed.
 */
const fillIn: CollectionBeforeChangeHook<RentalInquiry> = async ({ data, originalDoc, req }) => {
  const doc = { ...originalDoc, ...data } as Partial<RentalInquiry>
  const userId = req.user?.collection === 'users' ? req.user.id : undefined

  if (!doc.bookedDate && doc.preferredDate) data.bookedDate = doc.preferredDate
  if (!doc.bookedStart && doc.startTime) data.bookedStart = doc.startTime
  if (!doc.bookedEnd && doc.endTime) data.bookedEnd = doc.endTime
  if (!doc.bookedEventStart && doc.eventStart) data.bookedEventStart = doc.eventStart
  if (!doc.bookedEventEnd && doc.eventEnd) data.bookedEventEnd = doc.eventEnd

  // What the hall calendar has that day: checked on arrival, and again when the date or times
  // change (not on every save, or a rental would soon find its own calendar entry).
  const day = (data.bookedDate ?? doc.bookedDate)?.slice(0, 10)
  // A full-day rental keeps the hall busy all day.
  const start = doc.fullDay ? '00:00' : (data.bookedStart ?? doc.bookedStart)
  const end = doc.fullDay ? '24:00' : (data.bookedEnd ?? doc.bookedEnd)
  const moved =
    !originalDoc ||
    day !== originalDoc.bookedDate?.slice(0, 10) ||
    Boolean(doc.fullDay) !== Boolean(originalDoc.fullDay) ||
    (data.bookedStart ?? doc.bookedStart) !== originalDoc.bookedStart ||
    (data.bookedEnd ?? doc.bookedEnd) !== originalDoc.bookedEnd
  // A missing or failed check is retried only while the rental isn't on the calendar yet.
  const stale = !doc.calendarCheck || doc.calendarCheck.startsWith(CHECK_FAILED)
  const notYetOn = ['new', 'replied', 'held'].includes(doc.status ?? 'new') && !doc.onCalendar
  if (day && (moved || (stale && notYetOn))) {
    const settings = await req.payload.findGlobal({ slug: 'site-settings', depth: 0, req })
    data.calendarCheck = await checkCalendar(settings.googleCalendarId, day, start, end)
  }

  const rates = await req.payload.findGlobal({ slug: 'rentals', depth: 0, req })
  const price = rentalPrice(rates, {
    date: data.bookedDate ?? doc.bookedDate,
    startTime: data.bookedStart ?? doc.bookedStart,
    endTime: data.bookedEnd ?? doc.bookedEnd,
    fullDay: doc.fullDay,
    needsPA: doc.needsPA,
    spaces: doc.spaces,
  })
  if (doc.priceByHand && typeof doc.agreedRent === 'number') {
    data.rentDue = doc.agreedRent
    data.priceBreakdown = `Set by hand${doc.priceReason ? `: ${doc.priceReason}` : ''}. From the rates: ${price.ok ? `$${price.rent} (${price.breakdown})` : price.breakdown}`
  } else {
    data.rentDue = price.ok ? price.rent : null
    data.priceBreakdown = price.breakdown
  }
  if (doc.depositDue == null && price.deposit != null) data.depositDue = price.deposit

  const status = doc.status ?? 'new'
  if (originalDoc?.status === 'new' && status !== 'new' && !doc.handledBy && userId) {
    data.handledBy = userId
  }
  if (doc.lockBoxCodeSent && !originalDoc?.lockBoxCodeSent && userId)
    data.lockBoxCodeSentBy = userId

  if (
    ['new', 'replied', 'held'].includes(status) &&
    doc.agreementReceived &&
    doc.rentReceived &&
    doc.depositReceived
  ) {
    data.status = 'confirmed'
  }
  if (
    ['confirmed', 'after'].includes(data.status ?? status) &&
    doc.keyReturned &&
    doc.checklistReturned &&
    doc.depositOutcome
  ) {
    data.status = 'closed'
  }
  return data
}

export const RentalInquiries: CollectionConfig = {
  slug: 'rental-inquiries',
  labels: { singular: 'Rental', plural: 'Rentals' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'eventType', 'bookedDate', 'status', 'handledBy'],
    group: 'Inbox',
    description:
      'Every rental, from the request on the Rent the Hall page to the deposit. Schedulers move each one through its stages; the treasurer can record checks; any board member can add notes.',
  },
  defaultSort: '-createdAt',
  access: {
    // Visitors submit through the website form, which writes with server-side checks.
    create: isLoggedIn,
    read: isLoggedIn,
    update: isLoggedIn,
    delete: isAdmin,
  },
  hooks: { beforeChange: [fillIn] },
  fields: [
    ...editableBy(isSchedulerField, [
      {
        name: 'status',
        label: 'Stage',
        type: 'select',
        required: true,
        defaultValue: 'new',
        options: rentalStages,
        admin: {
          position: 'sidebar',
          description:
            'Moves to Confirmed by itself when the agreement and both checks are in, and to Closed when the key, checklist and deposit are done.',
        },
      },
      {
        name: 'handledBy',
        label: 'Handled by',
        type: 'relationship',
        relationTo: 'users',
        admin: {
          position: 'sidebar',
          description: 'Filled in with the first scheduler to move the request on from New.',
        },
      },
    ]),
    {
      name: 'calendarButton',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '/components/admin/AddToCalendar#AddToCalendar' },
      },
    },
    ...editableBy(isSchedulerField, [
      {
        name: 'onCalendar',
        label: 'Added to the Google Calendar',
        type: 'checkbox',
        admin: {
          position: 'sidebar',
          description:
            'A record only: ticking it does not add anything to the calendar. The Add to Google Calendar button above does that, and ticks this for you.',
        },
      },
    ]),
    {
      name: 'calendarCheck',
      label: 'Hall calendar that day',
      type: 'textarea',
      // Written only by the check itself (collection hooks run after field access).
      access: { create: () => false, update: () => false },
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Checked when the request arrives and whenever its date or times change.',
      },
    },
    {
      name: 'replies',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '/components/admin/RentalReplies#RentalReplies' },
      },
    },
    {
      name: 'boardNotes',
      type: 'textarea',
      admin: { position: 'sidebar', description: 'Only board members see these notes.' },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Request',
          description: 'What the renter sent from the website.',
          fields: editableBy(isSchedulerField, [
            {
              type: 'row',
              fields: [
                { name: 'name', type: 'text', required: true },
                { name: 'organization', type: 'text' },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'email', type: 'email', required: true },
                { name: 'phone', type: 'text' },
              ],
            },
            { name: 'eventType', type: 'select', required: true, options: eventTypes },
            { name: 'isPublic', label: 'Open to the public', type: 'checkbox' },
            {
              type: 'row',
              fields: [
                { name: 'preferredDate', type: 'date', required: true, admin: dayOnly },
                {
                  name: 'alternateDate',
                  type: 'date',
                  // The form no longer asks for one; kept for older requests.
                  admin: { ...dayOnly, condition: (data) => Boolean(data?.alternateDate) },
                },
              ],
            },
            {
              name: 'fullDay',
              label: 'Full day (the full-day rate, no times needed)',
              type: 'checkbox',
            },
            {
              type: 'row',
              fields: [
                { name: 'startTime', label: 'Arrive (setup)', type: 'text' },
                { name: 'eventStart', label: 'Event starts', type: 'text' },
                { name: 'eventEnd', label: 'Event ends', type: 'text' },
                { name: 'endTime', label: 'Leave (after cleanup)', type: 'text' },
              ],
            },
            { name: 'attendance', label: 'Expected attendance', type: 'number', min: 0 },
            { name: 'spaces', type: 'select', hasMany: true, options: spaces },
            {
              type: 'row',
              fields: [
                { name: 'needsPA', label: 'Wants the PA system', type: 'checkbox' },
                {
                  name: 'alcohol',
                  label: 'Serving alcohol (needs an insurance rider)',
                  type: 'checkbox',
                },
              ],
            },
            { name: 'message', type: 'textarea' },
          ]),
        },
        {
          label: 'Booking and price',
          description:
            'The date and times agreed with the renter. They start as what was requested; change them here if the renter moves the date. The rent is worked out from the current rates.',
          fields: editableBy(isSchedulerField, [
            {
              type: 'row',
              fields: [
                { name: 'bookedDate', label: 'Date', type: 'date', admin: dayOnly },
                {
                  name: 'bookedStart',
                  label: 'Hall from (setup)',
                  type: 'text',
                  admin: { description: '24-hour time, e.g. 14:00. The rent covers from here…' },
                },
                {
                  name: 'bookedEnd',
                  label: 'Hall until (cleanup done)',
                  type: 'text',
                  admin: { description: '…to here, e.g. 19:00' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'bookedEventStart',
                  label: 'Event starts',
                  type: 'text',
                  admin: { description: 'The event itself, as shown on the calendar, e.g. 15:00' },
                },
                {
                  name: 'bookedEventEnd',
                  label: 'Event ends',
                  type: 'text',
                  admin: { description: 'e.g. 18:00' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'rentDue',
                  label: 'Rent ($)',
                  type: 'number',
                  admin: { readOnly: true },
                },
                {
                  name: 'depositDue',
                  label: 'Deposit ($)',
                  type: 'number',
                  admin: { description: 'Separate check. Starts at the amount in the rates.' },
                },
              ],
            },
            {
              name: 'priceBreakdown',
              label: 'How the rent was worked out',
              type: 'text',
              admin: { readOnly: true },
            },
            {
              name: 'priceByHand',
              label: 'Set the rent by hand',
              type: 'checkbox',
              admin: {
                description:
                  'For a recurring or low-impact discount, a sustaining member’s free hours, or a cloakroom-only rental.',
              },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'agreedRent',
                  label: 'Agreed rent ($)',
                  type: 'number',
                  min: 0,
                  admin: { condition: (_, s) => Boolean(s?.priceByHand) },
                },
                {
                  name: 'priceReason',
                  label: 'Why',
                  type: 'text',
                  admin: { condition: (_, s) => Boolean(s?.priceByHand) },
                },
              ],
            },
          ]),
        },
        {
          label: 'Paperwork and checks',
          description:
            'Fill in each date as the item arrives. When all three are in, the rental moves to Confirmed.',
          fields: editableBy(isSchedulerOrTreasurerField, [
            {
              name: 'agreementReceived',
              label: 'Signed agreement received',
              type: 'date',
              admin: dayOnly,
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'rentReceived',
                  label: 'Rent check received',
                  type: 'date',
                  admin: dayOnly,
                },
                { name: 'rentCheckNumber', label: 'Check #', type: 'text' },
                { name: 'rentAmountReceived', label: 'Amount ($)', type: 'number', min: 0 },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'depositReceived',
                  label: 'Deposit check received',
                  type: 'date',
                  admin: dayOnly,
                },
                { name: 'depositCheckNumber', label: 'Check #', type: 'text' },
              ],
            },
          ]),
        },
        {
          label: 'Lock box and after',
          description: 'When all of these are done, the rental moves to Closed.',
          fields: [
            ...editableBy(isSchedulerField, [
              {
                type: 'row',
                fields: [
                  {
                    name: 'lockBoxCodeSent',
                    label: 'Lock box combination sent',
                    type: 'date',
                    admin: dayOnly,
                  },
                  {
                    name: 'lockBoxCodeSentBy',
                    label: 'Sent by',
                    type: 'relationship',
                    relationTo: 'users',
                    admin: { readOnly: true },
                  },
                ],
              },
              {
                type: 'row',
                fields: [
                  { name: 'keyReturned', label: 'Key back in the lock box', type: 'checkbox' },
                  { name: 'checklistReturned', label: 'Checklist returned', type: 'checkbox' },
                ],
              },
              {
                name: 'hallCondition',
                label: 'Condition of the hall',
                type: 'textarea',
                admin: { description: 'Anything broken, left behind or not cleaned.' },
              },
            ]),
            ...editableBy(isSchedulerOrTreasurerField, [
              {
                type: 'row',
                fields: [
                  {
                    name: 'depositOutcome',
                    label: 'Deposit',
                    type: 'select',
                    options: [
                      { label: 'Check shredded', value: 'shredded' },
                      { label: 'Check mailed back', value: 'returned' },
                      { label: 'Part kept', value: 'part-kept' },
                      { label: 'Kept in full', value: 'kept' },
                    ],
                  },
                  {
                    name: 'depositKept',
                    label: 'Amount kept ($)',
                    type: 'number',
                    min: 0,
                    admin: { condition: (_, s) => s?.depositOutcome === 'part-kept' },
                  },
                ],
              },
              {
                name: 'depositNote',
                label: 'Why it was kept',
                type: 'text',
                admin: {
                  condition: (_, s) =>
                    s?.depositOutcome === 'part-kept' || s?.depositOutcome === 'kept',
                },
              },
            ]),
          ],
        },
      ],
    },
  ],
}
