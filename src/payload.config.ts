import fs from 'fs'
import path from 'path'
import { sqliteD1Adapter } from '@payloadcms/db-d1-sqlite'
import { LinkFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import { CloudflareContext, getCloudflareContext } from '@opennextjs/cloudflare'
import { GetPlatformProxyOptions } from 'wrangler'
import { r2Storage } from '@payloadcms/storage-r2'

import { Tasks } from './collections/Tasks'
import { Suggestions } from './collections/Suggestions'
import { SuggestionComments } from './collections/SuggestionComments'
import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { News } from './collections/News'
import { RentalInquiries } from './collections/RentalInquiries'
import { RenterChecklists } from './collections/RenterChecklists'
import { Messages } from './collections/Messages'
import { Subscribers } from './collections/Subscribers'
import { SiteSettings } from './globals/SiteSettings'
import { UserGuide } from './globals/UserGuide'
import { Home } from './globals/Home'
import { Rentals } from './globals/Rentals'
import { HallCheckerDuty } from './globals/HallCheckerDuty'
import { RentalEmails } from './globals/RentalEmails'
import { isEditor, isLoggedIn } from './access'
import { payloadEmailAdapter } from './lib/email'
import { runDailyJob } from './lib/dailyJob'
import { hallToday } from './lib/rentalsPanel'
import { dailyJobKeyOk } from './lib/signedLinks'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)
const realpath = (value: string) => {
  try {
    return fs.existsSync(value) ? fs.realpathSync(value) : undefined
  } catch {
    return undefined
  }
}

const isCLI = process.argv.some((value) => {
  const resolved = realpath(value)
  if (!resolved) return false
  return (
    resolved.endsWith(path.join('payload', 'bin.js')) ||
    resolved.endsWith(path.join('next', 'dist', 'bin', 'next'))
  )
})
const isProduction = process.env.NODE_ENV === 'production'

const createLog =
  (level: string, fn: typeof console.log) => (objOrMsg: object | string, msg?: string) => {
    if (typeof objOrMsg === 'string') {
      fn(JSON.stringify({ level, msg: objOrMsg }))
    } else {
      fn(JSON.stringify({ level, ...objOrMsg, msg: msg ?? (objOrMsg as { msg?: string }).msg }))
    }
  }

const cloudflareLogger = {
  level: process.env.PAYLOAD_LOG_LEVEL || 'info',
  trace: createLog('trace', console.debug),
  debug: createLog('debug', console.debug),
  info: createLog('info', console.log),
  warn: createLog('warn', console.warn),
  error: createLog('error', console.error),
  fatal: createLog('fatal', console.error),
  silent: () => {},
} as any // Use PayloadLogger type when it's exported

// CLOUDFLARE_REMOTE_BINDINGS=false: build or run against the local database, no Cloudflare account needed.
const localBindings = process.env.CLOUDFLARE_REMOTE_BINDINGS === 'false'

const cloudflare =
  isCLI || !isProduction || localBindings
    ? await getCloudflareContextFromWrangler()
    : await getCloudflareContext({ async: true })

export default buildConfig({
  admin: {
    user: Users.slug,
    meta: {
      titleSuffix: ' — Montague Common Hall',
      icons: [{ rel: 'icon', type: 'image/png', url: '/images/mch_icon.png' }],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    components: {
      beforeDashboard: [
        '/components/admin/GuideLink#GuideLink',
        '/components/admin/RentalsPanel#RentalsPanel',
        '/components/admin/TodoDashboard#TodoDashboard',
        '/components/admin/Suggestions#SuggestionsDashboard',
      ],
    },
  },
  // The page behind both emailed links: choosing a first password, and a forgotten one.
  i18n: {
    translations: { en: { authentication: { resetPassword: 'Choose your password' } } },
  },
  collections: [
    Pages,
    News,
    Media,
    RentalInquiries,
    RenterChecklists,
    Messages,
    Subscribers,
    Tasks,
    Suggestions,
    SuggestionComments,
    Users,
  ],
  globals: [Home, Rentals, RentalEmails, SiteSettings, HallCheckerDuty, UserGuide],
  // Folders for Photos & files. Any board member can browse them; editors organise them.
  // Photos & files opens in its folders (src/lib/folderView), so the separate "Browse by
  // folder" page, which showed the same thing, is off.
  folders: {
    browseByFolder: false,
    collectionOverrides: [
      ({ collection }) => ({
        ...collection,
        labels: { singular: 'Folder', plural: 'Folders' },
        access: {
          ...collection.access,
          read: isLoggedIn,
          create: isEditor,
          update: isEditor,
          delete: isEditor,
        },
      }),
    ],
  },
  editor: lexicalEditor({
    // Internal links can point only to things the public website shows.
    features: ({ defaultFeatures }) => [
      ...defaultFeatures.filter((f) => f.key !== 'link'),
      LinkFeature({ enabledCollections: ['pages', 'news'] }),
    ],
  }),
  endpoints: [
    {
      // The morning job (src/lib/dailyJob.ts), called by the Cron Trigger in custom-worker.ts
      // with a key made from the day and the site's secret, so no one else can run it.
      path: '/daily',
      method: 'post',
      handler: async (req) => {
        const today = hallToday()
        if (!dailyJobKeyOk(today, req.headers.get('x-daily-key'))) {
          return Response.json({ error: 'Not allowed' }, { status: 403 })
        }
        const result = await runDailyJob(req.payload, today)
        req.payload.logger.info({ ...result, msg: 'Daily job done' })
        return Response.json(result)
      },
    },
  ],
  // Payload's own emails, such as "Forgot password?", go out like the rest of the site's.
  email: payloadEmailAdapter,
  secret: process.env.PAYLOAD_SECRET || '',
  // The most Cloudflare Workers allow. With the default, no one could sign in. See RUNBOOK.md.
  auth: { passwordHashIterations: 100000 },
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteD1Adapter({
    binding: cloudflare.env.D1,
    // Schema changes always go through migration files (npm run payload migrate:create), so the
    // local database and production are built the same way. See RUNBOOK.md.
    push: false,
  }),
  logger: isProduction ? cloudflareLogger : undefined,
  plugins: [
    r2Storage({
      bucket: cloudflare.env.R2,
      collections: { media: true },
    }),
  ],
})

// Adapted from https://github.com/opennextjs/opennextjs-cloudflare/blob/d00b3a13e42e65aad76fba41774815726422cc39/packages/cloudflare/src/api/cloudflare-context.ts#L328C36-L328C46
function getCloudflareContextFromWrangler(): Promise<CloudflareContext> {
  return import(/* webpackIgnore: true */ `${'__wrangler'.replaceAll('_', '')}`).then(
    ({ getPlatformProxy }) =>
      getPlatformProxy({
        environment: process.env.CLOUDFLARE_ENV,
        // Production builds and migrations talk to the live Cloudflare database.
        remoteBindings: isProduction && !localBindings,
      } satisfies GetPlatformProxyOptions),
  )
}
