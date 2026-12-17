import Link from 'next/link'
import type { ServerProps } from 'payload'

import type { User } from '@/payload-types'
import { currentHandler, readHandlers, rentalProgress } from '@/lib/rentalSteps'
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
          style={{ color: 'inherit', textDecoration: 'none', fontWeight: 600 }}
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

/** A colour per group, so each list is easy to find: red needs a reply, amber is waiting on
 * paperwork, green is coming up, grey is waiting on the renter or wrapping up. */
const accents: Record<string, { tint: string; bar: string; text: string }> = {
  offCalendar: {
    tint: 'var(--theme-error-100)',
    bar: 'var(--theme-error-500)',
    text: 'var(--theme-error-800)',
  },
  rent: {
    tint: 'var(--theme-error-100)',
    bar: 'var(--theme-error-500)',
    text: 'var(--theme-error-800)',
  },
  reply: {
    tint: 'var(--theme-error-100)',
    bar: 'var(--theme-error-500)',
    text: 'var(--theme-error-800)',
  },
  paperwork: {
    tint: 'var(--theme-warning-100)',
    bar: 'var(--theme-warning-600)',
    text: 'var(--theme-warning-800)',
  },
  coming: {
    tint: 'var(--theme-success-100)',
    bar: 'var(--theme-success-500)',
    text: 'var(--theme-success-800)',
  },
}
const neutral = {
  tint: 'var(--theme-elevation-100)',
  bar: 'var(--theme-elevation-500)',
  text: 'var(--theme-elevation-800)',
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
    where: {
      or: [
        { status: { not_in: ['closed', 'declined'] } },
        // Withdrawn or declined, but still to be taken off the Google Calendar.
        { and: [{ status: { equals: 'declined' } }, { onCalendar: { equals: true } }] },
      ],
    },
    depth: 0,
    limit: 500,
    pagination: false,
    overrideAccess: false,
    user,
  })
  // Who is handling each rental's current step, by name.
  const board = await payload.find({
    collection: 'users',
    depth: 0,
    limit: 500,
    pagination: false,
    select: { name: true, email: true },
  })
  const names = new Map(board.docs.map((u) => [u.id, u.name || u.email]))
  const rentals: PanelRental[] = docs.map((d) => {
    const progress = rentalProgress(
      { ...d, day: (d.bookedDate || d.preferredDate).slice(0, 10) },
      today,
    )
    const id = currentHandler(progress, readHandlers(d.stepHandlers))
    return { ...d, handledByName: id ? (names.get(id) ?? null) : null }
  })
  const u = user as Partial<User>
  const seesMoney = Boolean(u.roleAdmin || u.roleTreasurer || u.roleScheduler)
  const groups = groupRentals(rentals, today).filter((g) => g.key !== 'rent' || seesMoney)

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
          {groups.map((g) => {
            const accent = accents[g.key] ?? neutral
            return (
              <div
                key={g.key}
                style={{
                  background: 'var(--theme-elevation-50)',
                  borderRadius: 6,
                  borderTop: `4px solid ${accent.bar}`,
                  overflow: 'hidden',
                }}
              >
                <div style={{ background: accent.tint, padding: '10px 14px 8px' }}>
                  <h3
                    style={{
                      margin: 0,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      fontSize: '1.15em',
                      fontWeight: 700,
                      color: accent.text,
                    }}
                  >
                    {g.heading}
                    <span
                      aria-label={`${g.rows.length} rental${g.rows.length === 1 ? '' : 's'}`}
                      style={{
                        minWidth: 26,
                        padding: '1px 8px',
                        borderRadius: 999,
                        background: accent.bar,
                        color: 'var(--theme-bg)',
                        fontSize: '0.8em',
                        textAlign: 'center',
                      }}
                    >
                      {g.rows.length}
                    </span>
                  </h3>
                  <p style={{ ...muted, margin: '2px 0 0', color: accent.text, opacity: 0.85 }}>
                    {g.hint}
                  </p>
                </div>
                <ul style={{ listStyle: 'none', padding: '0 14px 4px', margin: 0 }}>
                  {g.rows.map((r) => (
                    <RentalRow key={r.id} r={r} />
                  ))}
                </ul>
              </div>
            )
          })}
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
