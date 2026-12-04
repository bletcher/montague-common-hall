import Link from 'next/link'

/** A pointer to the User's guide at the top of the dashboard. */
export function GuideLink() {
  return (
    <p style={{ margin: '0 0 calc(var(--base) * 1.5)', color: 'var(--theme-elevation-600)' }}>
      New here, or not sure how something works? See the{' '}
      <Link href="/admin/globals/user-guide">User’s guide</Link>.
    </p>
  )
}
