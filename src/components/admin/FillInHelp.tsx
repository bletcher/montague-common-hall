import { FILL_IN_HELP, RECEIVED_FILL_IN_HELP } from '@/lib/rentalEmailDefaults'
import type { ReplyKey } from '@/lib/rentalReplies'

/** The fill-ins one rental email can use, listed above its edit box (Content → Rental emails). */
export function FillInHelp({ emailKey }: { emailKey: 'received' | ReplyKey }) {
  const fillIns =
    emailKey === 'received'
      ? RECEIVED_FILL_IN_HELP
      : FILL_IN_HELP.filter((f) => !f.in || f.in.includes(emailKey))
  return (
    <details className="fill-in-help">
      <summary>Fill-ins you can use in this email</summary>
      <p>
        Type them exactly as shown, braces included.{' '}
        {emailKey === 'received'
          ? 'Each is replaced with what the renter chose on the form when the email is sent.'
          : 'Each is replaced for the rental when a scheduler clicks Draft in Gmail or Copy.'}
      </p>
      <ul>
        {fillIns.map((f) => (
          <li key={f.name}>
            <code>{`{${f.name}}`}</code> {f.means.replace(/ \*$/, '')}
            {f.means.endsWith('*') && (
              <span className="fill-in-help-empty">
                {' '}
                (sometimes empty, and then its line is left out)
              </span>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}
