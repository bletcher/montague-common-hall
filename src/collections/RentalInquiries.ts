import {
  APIError,
  type CollectionBeforeChangeHook,
  type CollectionConfig,
  type Field,
  type FieldAccess,
} from 'payload'

import {
  hasRole,
  isAdmin,
  isLoggedIn,
  isSchedulerField,
  isSchedulerOrTreasurerField,
  isWorkflowEditorField,
} from '../access'
import { rentalCheckers, type Duty } from '../lib/checkerDuty'
import { EVENT_TITLE_MAX, eventTypes, spaces } from '../lib/options'
import { CHECK_FAILED, checkCalendar } from '../lib/calendarCheck'
import { rentalPrice, samePriceInput, type PriceInput } from '../lib/rentalPrice'
import { FULL_DAY } from '../lib/rentalTimes'
import { readHandlers, type StepKey } from '../lib/rentalSteps'
import { hallCheckDone, mergeWorkflow, readWorkflow } from '../lib/rentalWorkflow'
import { checklistUrl } from '../lib/signedLinks'
import type { RentalInquiry } from '../payload-types'

/** Restrict who can change these fields; any board member can still read them and add notes. */
const editableBy = (access: FieldAccess, fields: Field[]): Field[] =>
  fields.map((f) =>
    f.type === 'row'
      ? { ...f, fields: editableBy(access, f.fields) }
      : ({ ...f, access: { ...('access' in f ? f.access : {}), update: access } } as Field),
  )

const dayOnly = { date: { pickerAppearance: 'dayOnly' as const, displayFormat: 'EEE d MMM yyyy' } }

const SECTION = '/components/admin/RentalSteps#RentalSection'

/** A numbered step of the rental, drawn like the steps of the Request a date form. */
const step = (key: StepKey, label: string, fields: Field[]): Field => ({
  type: 'collapsible',
  label,
  fields,
  admin: { components: { Field: { path: SECTION, clientProps: { step: key } } } },
})

/** A step that is all instructions and buttons, with no fields of its own. */
const stepWithoutFields = (key: StepKey): Field => ({
  name: `${key}Step`,
  type: 'ui',
  admin: { components: { Field: { path: SECTION, clientProps: { step: key } } } },
})

const NOT_SHOWN = '/components/admin/RentalSteps#NotShown'

/** A folded section of Details, below the steps. */
const details = (
  id: string,
  label: string,
  fields: Field[],
  options: { first?: boolean; description?: string } = {},
): Field => ({
  type: 'collapsible',
  label,
  fields,
  admin: {
    description: options.description,
    components: {
      Field: { path: SECTION, clientProps: { details: id, first: options.first } },
    },
  },
})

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
 * - whoever does a step is recorded as handling it, unless someone was already chosen;
 * - agreement, rent and deposit check all in → Confirmed (and back to Date held if one
 *   is taken out);
 * - key and checklist back and the deposit settled → Closed (and back if one is undone);
 * - the deposit is settled only after the hall check, and goes back only once the checklist is in;
 * - Checklist returned stays ticked once the renter has sent the checklist online, even if the
 *   rental page was open from before and is saved with it unticked.
 */
const fillIn: CollectionBeforeChangeHook<RentalInquiry> = async ({ data, originalDoc, req }) => {
  const user = req.user?.collection === 'users' ? req.user : undefined
  const userId = user?.id

  // Emails noted as sent, access and the hall check, merged with what's stored (the page may
  // have been open a while). Schedulers change all of it; the treasurer all but the hall check;
  // the rental's hall checker (step 7's Handled by, or whoever is on duty for its month) only
  // the hall check. Saves without a signed-in board member (the website, the daily job) are
  // trusted.
  if (data.workflow !== undefined || originalDoc) {
    const scheduler = !user || hasRole(user, 'scheduler')
    let mayCheck = scheduler
    if (!mayCheck && user && readWorkflow(data.workflow).hallCheck) {
      const day = String(
        data.bookedDate ??
          originalDoc?.bookedDate ??
          data.preferredDate ??
          originalDoc?.preferredDate ??
          '',
      ).slice(0, 10)
      const duty = (await req.payload.findGlobal({
        slug: 'hall-checker-duty',
        depth: 0,
        overrideAccess: true,
        req,
      })) as Duty
      const handlers = readHandlers(data.stepHandlers ?? originalDoc?.stepHandlers)
      mayCheck = rentalCheckers(handlers, duty, day).includes(user.id)
    }
    data.workflow = mergeWorkflow(originalDoc?.workflow, data.workflow ?? originalDoc?.workflow, {
      mayCheck,
      mayEditRest: scheduler || hasRole(user, 'treasurer'),
      ...(user ? { user: { id: user.id, name: user.name } } : {}),
    })
  }
  const doc = { ...originalDoc, ...data } as Partial<RentalInquiry>
  const wf = readWorkflow(doc.workflow)

  if (!doc.bookedDate && doc.preferredDate) data.bookedDate = doc.preferredDate
  if (!doc.bookedStart && doc.startTime) data.bookedStart = doc.startTime
  if (!doc.bookedEnd && doc.endTime) data.bookedEnd = doc.endTime
  if (!doc.bookedEventStart && doc.eventStart) data.bookedEventStart = doc.eventStart
  if (!doc.bookedEventEnd && doc.eventEnd) data.bookedEventEnd = doc.eventEnd

  // What the hall calendar has that day: checked on arrival, and again when the date or times
  // change (not on every save, or a rental would soon find its own calendar entry).
  const day = (data.bookedDate ?? doc.bookedDate)?.slice(0, 10)
  // A full-day rental has the hall from 8 am to 11 pm.
  const start = doc.fullDay ? FULL_DAY.from : (data.bookedStart ?? doc.bookedStart)
  const end = doc.fullDay ? FULL_DAY.to : (data.bookedEnd ?? doc.bookedEnd)
  const moved =
    !originalDoc ||
    day !== originalDoc.bookedDate?.slice(0, 10) ||
    Boolean(doc.fullDay) !== Boolean(originalDoc.fullDay) ||
    (data.bookedStart ?? doc.bookedStart) !== originalDoc.bookedStart ||
    (data.bookedEnd ?? doc.bookedEnd) !== originalDoc.bookedEnd
  // A missing or failed check is retried only while the rental isn't on the calendar yet.
  // Kept in the workflow field (the rentals table is at the database's column limit).
  const stale = !wf.calendarCheck || wf.calendarCheck.startsWith(CHECK_FAILED)
  const notYetOn = ['new', 'replied', 'held'].includes(doc.status ?? 'new') && !doc.onCalendar
  if (day && (moved || (stale && notYetOn))) {
    const settings = await req.payload.findGlobal({ slug: 'site-settings', depth: 0, req })
    const calendarCheck = await checkCalendar(settings.googleCalendarId, day, start, end)
    data.workflow = { ...wf, calendarCheck }
  }

  const rates = await req.payload.findGlobal({ slug: 'rentals', depth: 0, req })
  const priceInput = (r: Partial<RentalInquiry>): PriceInput => ({
    date: r.bookedDate,
    startTime: r.bookedStart,
    endTime: r.bookedEnd,
    fullDay: r.fullDay,
    needsPA: r.needsPA,
    spaces: r.spaces,
  })
  const booking = priceInput({
    ...doc,
    bookedDate: data.bookedDate ?? doc.bookedDate,
    bookedStart: data.bookedStart ?? doc.bookedStart,
    bookedEnd: data.bookedEnd ?? doc.bookedEnd,
  })
  const price = rentalPrice(rates, booking)
  if (doc.priceByHand && typeof doc.agreedRent === 'number') {
    data.rentDue = doc.agreedRent
    data.priceBreakdown = `Set by hand${doc.priceReason ? `: ${doc.priceReason}` : ''}. From the rates: ${price.ok ? `$${price.rent} (${price.breakdown})` : price.breakdown}`
  } else if (
    typeof originalDoc?.rentDue === 'number' &&
    !originalDoc.priceByHand &&
    samePriceInput(priceInput(originalDoc), booking)
  ) {
    // Nothing that sets the price has changed, so keep the rent the renter was told, even if the
    // rates have changed since.
    data.rentDue = originalDoc.rentDue
    data.priceBreakdown = originalDoc.priceBreakdown
  } else {
    data.rentDue = price.ok ? price.rent : null
    data.priceBreakdown = price.breakdown
  }
  if (doc.depositDue == null && price.deposit != null) data.depositDue = price.deposit

  // The website ticks Checklist returned when the renter sends the checklist; a rental page that
  // was open from before would otherwise untick it again when saved.
  if (originalDoc?.id && !doc.checklistReturned) {
    const { totalDocs } = await req.payload.count({
      collection: 'renter-checklists',
      where: { rental: { equals: originalDoc.id } },
      overrideAccess: true,
      req,
    })
    if (totalDocs > 0) data.checklistReturned = doc.checklistReturned = true
  }

  const status = doc.status ?? 'new'
  const was = originalDoc ?? ({} as Partial<RentalInquiry>)
  const paperworkIn = Boolean(doc.agreementReceived && doc.rentReceived && doc.depositReceived)
  const afterDone = Boolean(doc.keyReturned && doc.checklistReturned && doc.depositOutcome)

  // Whoever does a step is recorded as handling it, unless someone was already chosen.
  const handlers = readHandlers(doc.stepHandlers)
  const handled = (step: StepKey, didIt: unknown) => {
    if (didIt && userId && !handlers[step]) handlers[step] = userId
  }
  const HELD = ['held', 'confirmed', 'after', 'closed']
  handled('reply', was.status === 'new' && status !== 'new')
  handled('yes', originalDoc && HELD.includes(status) && !HELD.includes(was.status ?? ''))
  handled('calendar', doc.onCalendar && !was.onCalendar)
  handled(
    'paperwork',
    (doc.agreementReceived && !was.agreementReceived) ||
      (doc.rentReceived && !was.rentReceived) ||
      (doc.depositReceived && !was.depositReceived),
  )
  handled('lockbox', doc.lockBoxCodeSent && !was.lockBoxCodeSent)
  handled(
    'check',
    hallCheckDone(wf.hallCheck) && !hallCheckDone(readWorkflow(was.workflow).hallCheck),
  )
  // Not the deposit: step 7's Handled by is the hall checker, so whoever settles the deposit
  // isn't recorded there.
  handled(
    'after',
    (doc.keyReturned && !was.keyReturned) || (doc.checklistReturned && !was.checklistReturned),
  )
  data.stepHandlers = handlers

  // The deposit is settled only once the hall has been checked, and goes back only once the
  // renter's checklist is in too. Checked only when it changes.
  if (doc.depositOutcome && doc.depositOutcome !== was.depositOutcome) {
    const giveBack = ['destroyed', 'returned'].includes(doc.depositOutcome)
    const missing = [
      !hallCheckDone(wf.hallCheck) && 'the hall check (step 7)',
      giveBack && !doc.checklistReturned && 'the renter’s checklist (step 6)',
    ].filter(Boolean)
    if (missing.length) {
      throw new APIError(
        `The deposit can’t be settled yet. Still needed: ${missing.join('; ')}.`,
        400,
        null,
        true,
      )
    }
  }

  // The stage follows the paperwork and the after-event items, both ways, so unticking one by
  // mistake puts the rental back where it was.
  if (['new', 'replied', 'held'].includes(status) && paperworkIn) data.status = 'confirmed'
  if (status === 'confirmed' && !paperworkIn) data.status = 'held'
  if (['confirmed', 'after'].includes(data.status ?? status) && afterDone) data.status = 'closed'
  if (status === 'closed' && !afterDone) data.status = 'after'
  return data
}

export const RentalInquiries: CollectionConfig = {
  slug: 'rental-inquiries',
  labels: { singular: 'Rental', plural: 'Rentals' },
  admin: {
    useAsTitle: 'eventTitle',
    defaultColumns: ['eventTitle', 'name', 'eventType', 'bookedDate', 'status'],
    listSearchableFields: ['eventTitle', 'name', 'organization', 'email'],
    group: 'Inbox',
    description:
      'Every rental, from the request on the Request a date page to the deposit. Schedulers take each one through its steps; the treasurer can record payments; any board member can add notes.',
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
        // Not shown on the rental itself: the steps show where it is, and their buttons set it.
        admin: { components: { Field: NOT_SHOWN } },
      },
    ]),
    // Who handled each step, by user ID ({ reply: 3, calendar: 5, … }): chosen in each step's
    // heading, and filled in with whoever does the step. One field, not one per step, because
    // the rentals table is at the database's column limit.
    ...editableBy(isSchedulerOrTreasurerField, [
      {
        name: 'stepHandlers',
        label: 'Who handled each step',
        type: 'json',
        admin: { components: { Field: NOT_SHOWN } },
      },
    ]),
    // Emails sent to the renter (when, by whom), how they get in (lock box or key) and the hall
    // checker's report: set by the steps. One field for the same reason as stepHandlers
    // (src/lib/rentalWorkflow). Hall checkers may change only their report (see fillIn).
    {
      name: 'workflow',
      label: 'Emails sent, access and hall check',
      type: 'json',
      access: { update: isWorkflowEditorField },
      admin: { components: { Field: NOT_SHOWN } },
    },
    // The renter's private link to the online checklist, made from the rental's ID and the
    // site's secret. Not stored; only schedulers see it, to put in their emails.
    {
      name: 'checklistLink',
      type: 'text',
      virtual: true,
      access: { read: isSchedulerField, create: () => false, update: () => false },
      admin: { components: { Field: NOT_SHOWN } },
      hooks: {
        afterRead: [
          ({ data }) => {
            try {
              return data?.id ? checklistUrl(data.id as number) : undefined
            } catch {
              return undefined
            }
          },
        ],
      },
    },
    {
      name: 'overview',
      type: 'ui',
      admin: { components: { Field: '/components/admin/RentalSteps#RentalOverview' } },
    },
    stepWithoutFields('reply'),
    stepWithoutFields('yes'),
    step('calendar', 'Put the hold on the calendar', [
      ...editableBy(isSchedulerField, [
        {
          name: 'onCalendar',
          label: 'Added to the Google Calendar',
          type: 'checkbox',
          admin: {
            description:
              'A record only: ticking it does not add anything to the calendar. The Add to Google Calendar button does that, and ticks this for you.',
          },
        },
      ]),
    ]),
    step(
      'paperwork',
      'Collect the agreement, rent and deposit',
      editableBy(isSchedulerOrTreasurerField, [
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
              label: 'Rent received',
              type: 'date',
              admin: dayOnly,
            },
            { name: 'rentCheckNumber', label: 'Check #, or “Zeffy”', type: 'text' },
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
        {
          name: 'insuranceRiderReceived',
          label: 'Alcohol insurance rider received',
          type: 'checkbox',
          admin: {
            condition: (data) => Boolean(data?.alcohol),
            description:
              'They said alcohol will be served, so they need a liability insurance rider naming the Friends of the Montague Common Hall as additional insured. Tick when a copy arrives.',
          },
        },
      ]),
    ),
    step(
      'lockbox',
      'Lock box combination or key',
      editableBy(isSchedulerField, [
        {
          name: 'lockBoxCodeSent',
          label: 'Before your event email sent',
          type: 'date',
          admin: dayOnly,
        },
      ]),
    ),
    step('after', 'Checklist and key', [
      ...editableBy(isSchedulerField, [
        {
          type: 'row',
          fields: [
            { name: 'keyReturned', label: 'Key returned', type: 'checkbox' },
            {
              name: 'checklistReturned',
              label: 'Checklist returned',
              type: 'checkbox',
              admin: {
                description: 'Ticked by itself when the renter fills it in online.',
              },
            },
          ],
        },
      ]),
    ]),
    step('check', 'Check the hall and settle the deposit', [
      ...editableBy(isSchedulerOrTreasurerField, [
        {
          type: 'row',
          fields: [
            {
              name: 'depositOutcome',
              label: 'Deposit',
              type: 'select',
              options: [
                { label: 'Check destroyed', value: 'destroyed' },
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
            condition: (_, s) => s?.depositOutcome === 'part-kept' || s?.depositOutcome === 'kept',
          },
        },
      ]),
    ]),
    {
      name: 'boardNotes',
      label: 'Board notes',
      type: 'textarea',
      admin: {
        className: 'rs-board-notes',
        components: { afterInput: ['/components/admin/RentalSteps#UnsavedNotes'] },
        description: 'Anything the board should know. Only board members see these notes.',
      },
    },
    details(
      'details-request',
      'What the renter asked for',
      editableBy(isSchedulerField, [
        {
          name: 'eventTitle',
          label: 'Event title',
          type: 'text',
          required: true,
          maxLength: EVENT_TITLE_MAX,
          admin: {
            description:
              'What the renter calls it. A public event is listed on the hall calendar under this title; a private one shows there only as “Private event.”',
          },
        },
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
          fields: [{ name: 'preferredDate', type: 'date', required: true, admin: dayOnly }],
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
        {
          name: 'message',
          label: 'Notes for the board',
          type: 'textarea',
          admin: { description: 'From the renter, for the board only.' },
        },
        // A public event's note for the calendar and its tickets (src/lib/rentalListing). One
        // JSON field because the rentals table is at the database's column limit.
        {
          name: 'listing',
          label: 'For the public calendar',
          type: 'json',
          admin: { components: { Field: '/components/admin/ListingField#ListingField' } },
        },
      ]),
      {
        first: true,
      },
    ),
    details(
      'details-booking',
      'Date, times and rent',
      editableBy(isSchedulerField, [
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
      {
        description:
          'The date and times agreed with the renter. They start as what was requested; change them here if the renter moves the date. If you change the date, times, spaces or PA system, the rent is worked out again from the current rates when you save. Otherwise it stays as it was, even if the rates change.',
      },
    ),
  ],
}
