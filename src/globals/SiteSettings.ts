import type { Field, GlobalConfig } from 'payload'

import { anyone, isAdminField, isScheduler, isSchedulerField } from '../access'
import { TIP_NOTE } from '../lib/donations'
import { ALCOHOL_POLICY, MAX_ATTENDANCE } from '../lib/rentalRules'
import { httpsOnly } from '../lib/validate'

/** Everything except the Rentals tab: only admins can change it. */
const adminsOnly = (fields: Field[]): Field[] =>
  fields.map(
    (f) =>
      ({
        ...f,
        access: { ...('access' in f ? f.access : {}), update: isAdminField },
      }) as Field,
  )

/** One of the two giving boxes on the Donate page. */
const donateOption = (
  name: string,
  d: { label: string; heading: string; text: string; note: string; buttonLabel: string },
): Field => ({
  name,
  label: d.label,
  type: 'group',
  fields: [
    { name: 'heading', type: 'text', defaultValue: d.heading },
    { name: 'text', type: 'textarea', defaultValue: d.text },
    { name: 'note', label: 'Small print', type: 'textarea', defaultValue: d.note },
    { name: 'buttonLabel', type: 'text', defaultValue: d.buttonLabel },
    {
      name: 'link',
      label: 'Givebutter campaign link',
      type: 'text',
      validate: httpsOnly,
      admin: {
        description:
          'The campaign’s public page, e.g. https://givebutter.com/montaguecommonhall. The button opens it if there is no widget ID, and it is also shown as a backup link.',
      },
    },
    {
      name: 'widgetId',
      label: 'Givebutter button widget ID',
      type: 'text',
      admin: {
        description:
          'Optional. Makes the button open Givebutter’s checkout in a pop-up on this page. In the campaign: Sharing > Widgets > Button; copy the id="…" value from its code. Set the button’s colour and wording in Givebutter.',
      },
    },
  ],
})

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Site settings',
  admin: { group: 'Admin' },
  // Schedulers can save this global only to change the lock box combination; every other field
  // is admin-only (adminsOnly below).
  access: { read: anyone, update: isScheduler },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Contact details',
          fields: adminsOnly([
            {
              name: 'streetAddress',
              type: 'text',
              required: true,
              defaultValue: '34 Main Street, Montague Center, MA 01351',
            },
            {
              name: 'mailingAddress',
              type: 'text',
              required: true,
              defaultValue: 'PO Box 223, Montague, MA 01351',
            },
            {
              name: 'email',
              label: 'Public email address',
              type: 'email',
              required: true,
              defaultValue: 'info@montaguecommonhall.org',
            },
            {
              name: 'notificationEmail',
              label: 'Send website form submissions to',
              type: 'email',
              required: true,
              defaultValue: 'info@montaguecommonhall.org',
              admin: {
                description:
                  'Contact messages come here. Rental requests go to the board members ticked as Scheduler, or here if nobody is.',
              },
            },
            {
              name: 'facebookUrl',
              type: 'text',
              defaultValue: 'https://www.facebook.com/MontagueCommonHall/',
            },
            {
              name: 'mapUrl',
              label: 'Map link',
              type: 'text',
              defaultValue: 'https://maps.app.goo.gl/1Y94fMWp59Ld51Ez7',
            },
          ]),
        },
        {
          label: 'Calendar',
          fields: adminsOnly([
            {
              name: 'googleCalendarId',
              type: 'text',
              admin: {
                description:
                  'From Google Calendar → Settings → this calendar → "Integrate calendar" → Calendar ID. The calendar must be set to public.',
              },
            },
          ]),
        },
        {
          label: 'Donations',
          description:
            'The two ways to give shown on the Donate page, in the order they appear. The page title, intro, photo, and the text under the two boxes (check and tax details) are edited under Pages → Donate.',
          fields: adminsOnly([
            donateOption('monthly', {
              label: 'Sustaining membership',
              heading: 'Become a sustaining member',
              text: 'Help cover the everyday costs of keeping the Hall open, welcoming, and affordable.',
              note: 'Members giving $10 or more per month receive four free rental hours a year after their first year.',
              buttonLabel: 'Give monthly',
            }),
            donateOption('oneTime', {
              label: 'One-time gift',
              heading: 'Make a one-time gift',
              text: 'Help bring our accessibility plans to life and support future improvements to the Hall.',
              note: 'Donors of $500 or more may request a personalized engraved brick.',
              buttonLabel: 'Donate now',
            }),
            {
              name: 'tipNote',
              label: 'Note about Givebutter’s tip',
              type: 'textarea',
              defaultValue: TIP_NOTE,
              admin: { description: 'Shown under the two boxes. Leave empty to show nothing.' },
            },
            {
              name: 'givebutterAccountId',
              type: 'text',
              admin: {
                description:
                  'Needed for the Givebutter pop-up buttons. In Givebutter: Settings > Developers > Widgets; it is the part after "acct=" in the install code.',
              },
            },
          ]),
        },
        {
          label: 'Announcement bar',
          fields: adminsOnly([
            { name: 'announcementOn', label: 'Show announcement', type: 'checkbox' },
            { name: 'announcementText', type: 'text' },
            { name: 'announcementLink', type: 'text' },
          ]),
        },
        {
          label: 'Rentals',
          description:
            'Schedulers and admins can change this tab, except the payment link, which only admins can. The lock box combination and the payment link are never shown on the public website; the attendance limit and alcohol policy are.',
          fields: [
            {
              name: 'lockBoxCode',
              label: 'Lock box combination',
              type: 'text',
              access: { read: isSchedulerField, update: isSchedulerField },
              admin: {
                description:
                  'The combination for the key lock box at the hall. Schedulers give it to renters once a rental is confirmed. Change it here whenever the box is reset.',
              },
            },
            {
              name: 'rentPaymentUrl',
              label: 'Link for paying rent online',
              type: 'text',
              validate: httpsOnly,
              // Admins only, because it decides where renters' money goes.
              access: { read: isSchedulerField, update: isAdminField },
              admin: {
                description:
                  'The Hall’s Zeffy page for rent. The “Date available” and “Paperwork reminder” emails give it to renters with the exact amount to enter. Leave empty to take checks only. Only admins can change it.',
              },
            },
            {
              name: 'maxAttendance',
              label: 'Most people allowed in the hall',
              type: 'number',
              min: 1,
              defaultValue: MAX_ATTENDANCE,
              admin: {
                description:
                  'The Request a date form won’t accept a larger expected attendance, and says what the limit is.',
              },
            },
            {
              name: 'alcoholPolicy',
              label: 'Alcohol policy',
              type: 'textarea',
              defaultValue: ALCOHOL_POLICY,
              admin: {
                description:
                  'Sent to renters who say alcohol will be served: in the automatic email after they send the form, and in the “Date available” reply.',
              },
            },
          ],
        },
      ],
    },
  ],
}
