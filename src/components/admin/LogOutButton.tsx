'use client'

import { useAuth, useConfig, useDocumentInfo } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'

import type { User } from '@/payload-types'

/**
 * On your own account page: a plain "Log out" button, so you can sign in as someone else.
 * (Payload's own log-out link is a small icon at the foot of the menu.)
 */
export function LogOutButton() {
  const { user } = useAuth<User>()
  const { id } = useDocumentInfo()
  const { config } = useConfig()
  if (!user || String(id) !== String(user.id)) return null

  const href = formatAdminURL({
    adminRoute: config.routes.admin,
    path: config.admin.routes.logout,
  })
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flexWrap: 'wrap',
        marginBottom: 'calc(var(--base) * 1.5)',
      }}
    >
      <span>
        You are signed in as <strong>{user.name || user.email}</strong>.
      </span>
      <a className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }} href={href}>
        Log out
      </a>
      <span style={{ color: 'var(--theme-elevation-500)', fontSize: '0.85em' }}>
        Log out to sign in as someone else.
      </span>
    </div>
  )
}
