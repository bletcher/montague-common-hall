'use client'

import { useField, useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import { sameValue } from '@/lib/rentalSteps'

/**
 * A rental's stage is one field that several places on the page can change: step 1's emails, step
 * 2's buttons and the links under the booking. So each says when it has, for the reminder to save
 * to show there and nowhere else.
 */
const STAGE = 'rental-stage:set'

/** Sets the rental's stage (kept with Save) from this part of the page. */
export function useSetStage(from: string) {
  const status = useField<string>({ path: 'status' })
  return (to: string) => {
    status.setValue(to)
    window.dispatchEvent(new CustomEvent(STAGE, { detail: from }))
  }
}

/** Whether this part of the page was the last to change the stage, and it isn't saved yet. */
export function useStageUnsaved(from: string) {
  const [here, setHere] = useState(false)
  useEffect(() => {
    const onStage = (e: Event) => setHere((e as CustomEvent<string>).detail === from)
    window.addEventListener(STAGE, onStage)
    return () => window.removeEventListener(STAGE, onStage)
  }, [from])
  const changed = useFormFields(
    ([fields]) => !sameValue(fields.status?.initialValue, fields.status?.value),
  )
  return here && changed
}
