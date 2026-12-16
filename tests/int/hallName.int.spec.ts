import { describe, expect, it } from 'vitest'

import { capitalizeHall } from '@/lib/hallName'

describe('“the Hall”', () => {
  it('is capitalized when it means the building', () => {
    expect(capitalizeHall('The hall is run by volunteers. Rent the hall!')).toBe(
      'The Hall is run by volunteers. Rent the Hall!',
    )
    expect(capitalizeHall('We are fond of our old hall and the hall’s floor.')).toBe(
      'We are fond of our old Hall and the Hall’s floor.',
    )
    expect(capitalizeHall('It shows on the hall calendar.')).toBe('It shows on the Hall calendar.')
  })

  it('leaves rooms and other halls alone', () => {
    const rooms = 'A historic hall: the main hall, the front hall and a dining hall. The halls.'
    expect(capitalizeHall(rooms)).toBe(rooms)
  })
})
