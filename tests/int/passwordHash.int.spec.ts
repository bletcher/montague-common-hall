import { pbkdf2Sync } from 'crypto'
import { pathToFileURL } from 'url'
import path from 'path'
import { describe, expect, it } from 'vitest'

// Not exported by Payload, so loaded by path: this is the code patches/payload+*.patch changes.
const { authenticateLocalStrategy } = await import(
  /* @vite-ignore */ pathToFileURL(
    path.resolve('node_modules/payload/dist/auth/strategies/local/authenticate.js'),
  ).href
)

const salt = 'ab'.repeat(32)
const hashOf = (prefix: string) =>
  prefix + pbkdf2Sync('correct horse', salt, 100000, 32, 'sha256').toString('hex')
const signIn = (prefix: string, password: string) =>
  authenticateLocalStrategy({
    doc: { hash: hashOf(prefix), salt },
    password,
    passwordHashIterations: 100000,
  })

// If this fails after updating Payload, do NOT deploy: board members couldn't sign in.
describe('board members’ saved passwords', () => {
  it('from before Payload 3.93 still work, and are re-saved in the new form', async () => {
    expect(await signIn('pbkdf2-sha256-v1:', 'correct horse')).toMatchObject({
      shouldUpdatePasswordHash: true,
    })
    expect(await signIn('pbkdf2-sha256-v1:', 'wrong')).toBeNull()
  })
  it('in the new form work', async () => {
    expect(await signIn('pbkdf2-sha256-100k-v1:', 'correct horse')).toMatchObject({
      shouldUpdatePasswordHash: false,
    })
  })
})
