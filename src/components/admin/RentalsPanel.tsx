import Link from 'next/link'
import type { ServerProps } from 'payload'

import type { User } from '@/payload-types'
import {
  daysBefore,
  groupRentals,
  hallToday,
  moneySummary,
  type PanelRental,
  type Row,
} from '@/lib/rentalsPanel'

const muted = { color: 'var(--theme-elevation-500)', fontSize: '0.85em' } as const
const money = (n: number) => `$${n.toLocaleString('en-US')}`

function RentalRow({ r }: { r: Row }) {
  return (
    <li style={{ padding: '8px 0', borderTop: '1px solid var(--theme-elevation-100)' }}>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'space-between' }}>
        <Link
          href={`/admin/collections/rental-inquiries/${r.id}`}
          style={{ color: 'inherit', textDecoration: 'none', fontWeight: 500 }}
        >
          {r.title}
        </Link>
        <span
          style={{
            whiteSpace: 'nowrap',
            ...(r.late ? { color: 'var(--theme-error-500)', fontWeight: 600 } : muted),
          }}
        >
          {r.when}
        </span>
      </div>
      <div style={muted}>{r.detail}</div>
      {r.warning && (
        <div style={{ color: 'var(--theme-error-500)', fontSize: '0.85em' }}>{r.warning}</div>
      )}
      {r.ticks && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
          {r.ticks.map((t) => (
            <span
              key={t.label}
              style={{
                fontSize: '0.8em',
                padding: '0 6px',
                borderRadius: 4,
                background: t.done ? 'var(--theme-success-100)' : 'var(--theme-warning-100)',
                color: t.done ? 'var(--theme-success-800)' : 'var(--theme-warning-800)',
              }}
            >
              {t.done ? '✓' : '○'} {t.label}
            </span>
          ))}
        </div>
      )}
    </li>
  )
}

/**
 * Rentals that need something, grouped by what is needed, at the top of the admin dashboard.
 * Loading it also moves confirmed rentals whose date has passed to "After the event".
 */
export async function RentalsPanel({ payload, user }: ServerProps) {
  if (!user) return null
  const today = hallToday()

  try {
    await payload.update({
      collection: 'rental-inquiries',
      where: {
        and: [
          { status: { equals: 'confirmed' } },
          { bookedDate: { less_than: `${today}T00:00:00.000Z` } },
        ],
      },
      data: { status: 'after' },
      depth: 0,
      overrideAccess: true,
    })
  } catch (err) {
    payload.logger.error({ err }, 'Could not move past rentals to After the event')
  }

  const { docs } = await payload.find({
    collection: 'rental-inquiries',
    where: { status: { not_in: ['closed', 'declined'] } },
    depth: 1,
    limit: 500,
    pagination: false,
    overrideAccess: false,
    user,
  })
  const rentals: PanelRental[] = docs.map((d) => ({
    ...d,
    handledByName:
      d.handledBy && typeof d.handledBy === 'object' ? d.handledBy.name || d.handledBy.email : null,
  }))
  const groups = groupRentals(rentals, today)

  const u = user as Partial<User>
  const seesMoney = Boolean(u.roleAdmin || u.roleTreasurer || u.roleScheduler)
  let summary: ReturnType<typeof moneySummary> | null = null
  if (seesMoney) {
    const yearAgo = `${daysBefore(today, 366)}T00:00:00.000Z`
    const moneyDocs = await payload.find({
      collection: 'rental-inquiries',
      where: {
        or: [
          { rentReceived: { greater_than: yearAgo } },
          {
            and: [{ depositReceived: { exists: true } }, { depositOutcome: { exists: false } }],
          },
        ],
      },
      depth: 0,
      limit: 1000,
      pagination: false,
      overrideAccess: false,
      user,
    })
    summary = moneySummary(moneyDocs.docs, today)
  }

  return (
    <section style={{ marginBottom: 'calc(var(--base) * 2)' }}>
      <h2 style={{ marginBottom: 'calc(var(--base) / 2)' }}>Rentals</h2>
      {groups.length === 0 ? (
        <p>No rentals need anything right now.</p>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
            gap: 16,
            alignItems: 'start',
          }}
        >
          {groups.map((g) => (
            <div
              key={g.key}
              style={{
                background: 'var(--theme-elevation-50)',
                borderRadius: 6,
                padding: '12px 14px 4px',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.05em' }}>
                {g.heading} <span style={muted}>({g.rows.length})</span>
              </h3>
              <p style={{ ...muted, margin: '2px 0 6px' }}>{g.hint}</p>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {g.rows.map((r) => (
                  <RentalRow key={r.id} r={r} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      <p style={{ marginTop: 8, fontSize: '0.85em' }}>
        <Link href="/admin/collections/rental-inquiries">All rentals</Link>
        {summary &&
          ` · Last 12 months: ${summary.rentals} rental${summary.rentals === 1 ? '' : 's'}, ${money(summary.rent)} rent received · ${summary.depositsHeld} deposit check${summary.depositsHeld === 1 ? '' : 's'} held (${money(summary.deposits)})`}
      </p>
    </section>
  )
}
