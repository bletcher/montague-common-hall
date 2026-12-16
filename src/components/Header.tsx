'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

export const NAV = [
  { href: '/about', label: 'About' },
  { href: '/rent', label: 'Rentals' },
  { href: '/calendar', label: 'Calendar' },
  { href: '/get-involved', label: 'Get Involved' },
  { href: '/directions', label: 'Directions' },
  { href: '/contact', label: 'Contact' },
]

export function Header() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  const isCurrent = (href: string) => pathname.startsWith(href)

  return (
    <header className="site-header">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="brand-bar">
        <div className="container brand-inner">
          <Link href="/" className="brand">
            <span className="brand-name">Montague Common Hall</span>
            <span className="brand-tag">Community Center &amp; Performing Arts Space in Western Massachusetts</span>
          </Link>
        </div>
      </div>
      <nav className="nav" aria-label="Main">
        <div className="container nav-inner">
          <button
            type="button"
            className="nav-toggle"
            aria-expanded={open}
            aria-controls="nav-list"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? 'Close menu' : 'Menu'}
          </button>
          <ul id="nav-list" className={open ? 'nav-list open' : 'nav-list'}>
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isCurrent(item.href) ? 'page' : undefined}
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {/* Donate sits apart as a button, and stays visible on phones when the menu is closed. On
              the Donate page itself it is greyed out and not a link, so it can't look broken. */}
          {isCurrent('/donate') ? (
            <span className="button button-small nav-donate nav-donate-here" aria-current="page">
              Donate
            </span>
          ) : (
            <Link href="/donate" className="button button-small nav-donate" onClick={() => setOpen(false)}>
              Donate
            </Link>
          )}
        </div>
      </nav>
    </header>
  )
}
