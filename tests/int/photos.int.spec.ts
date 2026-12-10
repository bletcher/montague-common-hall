import { describe, expect, it } from 'vitest'

import { photoSources } from '@/lib/photos'

const photo = { filename: 'a b.png', mimeType: 'image/png', url: '/api/media/file/a%20b.png', updatedAt: '1970-01-01T00:00:00.007Z' }

describe('photo sizes', () => {
  it('offers every size of a large photo', () => {
    const { src, srcSet } = photoSources({ ...photo, width: 4000 })
    expect(src).toBe('/photos/1600/a%20b.png?v=7')
    expect(srcSet).toBe(
      '/photos/480/a%20b.png?v=7 480w, /photos/800/a%20b.png?v=7 800w, /photos/1200/a%20b.png?v=7 1200w, /photos/1600/a%20b.png?v=7 1600w',
    )
  })
  it('stops at the size that shows a small photo in full', () => {
    expect(photoSources({ ...photo, width: 700 }).srcSet).toBe(
      '/photos/480/a%20b.png?v=7 480w, /photos/800/a%20b.png?v=7 700w',
    )
  })
  it('shows drawings and animations as uploaded', () => {
    expect(photoSources({ ...photo, mimeType: 'image/svg+xml', width: 700 })).toEqual({ src: photo.url })
  })
})
