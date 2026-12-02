import type { Field, GlobalConfig } from 'payload'

import { anyone, isAdmin } from '../access'

const httpsOnly = (value: unknown) =>
  !value || /^https:\/\/\S+$/.test(String(value)) || 'Use a full link starting with https://'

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
  access: { read: anyone, update: isAdmin },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Contact details',
          fields: [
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
          ],
        },
        {
          label: 'Calendar',
          fields: [
            {
              name: 'googleCalendarId',
              type: 'text',
              admin: {
                description:
                  'From Google Calendar → Settings → this calendar → "Integrate calendar" → Calendar ID. The calendar must be set to public.',
              },
            },
          ],
        },
        {
          label: 'Donations',
          description:
            'The two ways to give shown on the Donate page. The page title, intro, photo, and the text under the two boxes (check and tax details) are edited under Pages → Donate.',
          fields: [
            donateOption('oneTime', {
              label: 'One-time gift',
              heading: 'Make a one-time gift',
              text: 'Help bring our accessibility plans to life and support future improvements to the Hall.',
              note: 'Donors of $500 or more may request a personalized engraved brick.',
              buttonLabel: 'Donate now',
            }),
            donateOption('monthly', {
              label: 'Sustaining membership',
              heading: 'Become a sustaining member',
              text: 'Help cover the everyday costs of keeping the Hall open, welcoming, and affordable.',
              note: 'Members giving $10 or more per month receive four free rental hours a year after their first year.',
              buttonLabel: 'Give monthly',
            }),
            {
              name: 'givebutterAccountId',
              type: 'text',
              admin: {
                description:
                  'Needed for the Givebutter pop-up buttons. In Givebutter: Settings > Developers > Widgets; it is the part after "acct=" in the install code.',
              },
            },
          ],
        },
        {
          label: 'Announcement bar',
          fields: [
            { name: 'announcementOn', label: 'Show announcement', type: 'checkbox' },
            { name: 'announcementText', type: 'text' },
            { name: 'announcementLink', type: 'text' },
          ],
        },
      ],
    },
  ],
}
