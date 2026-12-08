/**
 * Starting values for the rental rules that schedulers can change under Site settings → Rentals.
 */

/** The most people allowed in the hall, until a scheduler changes it. */
export const MAX_ATTENDANCE = 120

/** The alcohol policy sent to renters who say alcohol will be served. */
export const ALCOHOL_POLICY =
  'Alcohol is allowed only by special arrangement, and only wine and beer at private events. If we approve alcohol for your event, you must get liability insurance (usually a one-day rider on a homeowner’s policy) naming the Friends of the Montague Common Hall as additional insured, and send us a copy. Alcohol can never be sold or made on the premises.'

/** The limit to use: the setting if it is a sensible number, otherwise the starting value. */
export const attendanceLimit = (setting: unknown) =>
  typeof setting === 'number' && Number.isFinite(setting) && setting >= 1
    ? Math.floor(setting)
    : MAX_ATTENDANCE

/** The policy to send: the setting, or the starting text if it has been left empty. */
export const alcoholPolicy = (setting: unknown) =>
  typeof setting === 'string' && setting.trim() ? setting.trim() : ALCOHOL_POLICY
