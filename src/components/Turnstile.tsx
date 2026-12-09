'use client'

import { startTransition, useEffect, useRef, type FormEvent } from 'react'

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string
      remove: (id: string) => void
      reset: (id: string) => void
    }
    __turnstileLoading?: Promise<void>
  }
}

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  window.__turnstileLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Turnstile failed to load'))
    document.head.appendChild(script)
  })
  return window.__turnstileLoading
}

/**
 * Sends a form to its server action without clearing it. React empties a form after its action
 * runs, so a visitor who got an error (too many people, say) would have to type it all again.
 */
export const keepFormOnSubmit =
  (action: (form: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    startTransition(() => action(form))
  }

/**
 * Cloudflare's spam check. Adds a hidden "cf-turnstile-response" field to the surrounding form.
 * Rendered explicitly so it also works after client-side page navigation. Each check can be used
 * once, so it starts again whenever `resetOn` changes (pass the form's result, so a visitor who
 * got an error can fix it and send again).
 */
export function Turnstile({ siteKey, resetOn }: { siteKey: string; resetOn?: unknown }) {
  const ref = useRef<HTMLDivElement>(null)
  const widget = useRef<string | undefined>(undefined)
  const firstResult = useRef(resetOn)

  useEffect(() => {
    const el = ref.current
    let cancelled = false
    loadTurnstile()
      .then(() => {
        if (cancelled || !el || !window.turnstile) return
        widget.current = window.turnstile.render(el, {
          sitekey: siteKey,
          theme: 'light',
          size: 'flexible',
          // Shown only if Cloudflare needs the visitor to do something; no "Success!" box otherwise.
          appearance: 'interaction-only',
        })
      })
      .catch((err) => console.error(err))
    return () => {
      cancelled = true
      const widgetId = widget.current
      widget.current = undefined
      // When a form is swapped for its thank-you message the container is already gone;
      // Turnstile then throws while tidying up, which is harmless.
      if (!widgetId || !window.turnstile) return
      try {
        window.turnstile.remove(widgetId)
      } catch {
        // ignore
      }
    }
  }, [siteKey])

  useEffect(() => {
    if (resetOn === firstResult.current || !widget.current || !window.turnstile) return
    try {
      window.turnstile.reset(widget.current)
    } catch {
      // ignore
    }
  }, [resetOn])

  return <div ref={ref} className="turnstile" />
}
