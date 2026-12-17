# Runbook — montaguecommonhall.org

For the people who maintain the site's code. Board members who only edit content need the **User's
guide** in the admin, not this file. **New to this job?** Start with the **Website maintainer** tab of
that guide, which covers the accounts, setting up a computer, and working with Claude.

## How the pieces fit

| Piece | Where | Who changes it |
| --- | --- | --- |
| Website and admin panel | This repo → Cloudflare Worker `montague-common-hall` | Maintainers, through pull requests |
| Content (pages, rates, photos, inquiries) | Cloudflare D1 database `montague-common-hall`, files in R2 bucket `montague-common-hall-media` | Board members, at `/admin` |
| Events | The hall's public Google Calendar | Board members, in Google Calendar |
| Donations and newsletter | Givebutter | Treasurer / board |
| Rent paid online | Zeffy (the link is in Site settings → Rentals; nothing comes back to the website) | Treasurer / board |
| Mailboxes (`info@`) | Google Workspace for Nonprofits | Workspace admin |
| Website email (form notifications) | Cloudflare Email Sending, from `website@mail.montaguecommonhall.org` | Maintainers |
| Domain registration | Namecheap (board member's account) | Board |
| DNS | Cloudflare (after cutover) | Maintainers |
| Backups | Worker `montague-common-hall-backup` (`backup/`) → R2 bucket `montague-common-hall-backups`, nightly | Automatic |
| Morning job (rentals move to After the event; hall checkers emailed) | Cron Trigger on the Worker, 13:00 UTC (`wrangler.jsonc` → `custom-worker.ts` → `POST /api/daily`) | Automatic |

Content edits never need a deploy. Code changes deploy automatically when merged to `main`.

## Local development

```sh
npm ci
cp .env.example .env          # then set PAYLOAD_SECRET to a long random string
npx payload migrate           # builds the local database from src/migrations
npm run seed                  # loads the starting content; creates admin@localhost.test / local-dev-only
npm run dev                   # http://localhost:3000, admin at /admin
```

The local database lives in `.wrangler/state/` (not committed). Delete that folder to start over.
Without API keys the site shows sample calendar events, uses Cloudflare's always-pass spam-check
keys, and prints emails to the console.

## Changing the content model (collections, globals, fields)

The database is only ever changed through migration files, locally and in production
(`push: false` in `src/payload.config.ts`).

1. Edit the collection or global in `src/collections/` or `src/globals/`.
2. `npm run payload migrate:create <short_name>` — writes a file to `src/migrations/`.
3. `npx payload migrate` — applies it to your local database.
4. `npm run generate:types:payload` — refreshes `src/payload-types.ts`.
5. Commit all of it. CI fails if a field change has no matching migration.

Production applies pending migrations at the start of every deploy, before the new code goes live.
Prefer additive changes (new optional fields). Renaming or removing a field drops its data —
take a manual backup first (below).

**Read every generated migration before committing it.** If it contains `CREATE TABLE __new_…`
followed by `DROP TABLE`, it is rebuilding a table. On D1, dropping a table that other tables
point at (arrays, blocks, relationships) can cascade and **delete their rows** — e.g. rebuilding
`rentals` would wipe the rates, FAQ, and documents. Changing `required`, `defaultValue`, or
removing a field with a relationship all trigger rebuilds. Instead, leave the old field in place
with `admin: { hidden: true }` (see `src/globals/Rentals.ts`), or write the migration by hand.

Data-only changes (creating starting content) can be hand-written migrations too; see
`src/migrations/20261006_220000_system_pages.ts`. Add them to `src/migrations/index.ts`.

## Pages the board can edit

Every page except Home is a document under **Pages** in the admin panel. On Rent the Hall,
Calendar, Donate, and Contact the page text appears first and the code adds the rates,
calendar, donation buttons, or form below it. The pages listed in
`src/lib/system-pages.ts` can't be deleted or have their web address changed, because the menu
links to them. New pages the board creates appear at `/<slug>` but aren't added to the menu
automatically — the menu is in `src/components/Header.tsx`.

There is no News page: `/news` goes to Get Involved. The old posts (**Old news posts** in the admin) still
open at `/news/<slug>`, because old links and the old site's addresses lead to them.

## The User's guide

The board's guide is the **Board → User's guide** global (`src/globals/UserGuide.ts`). Its Read
tab lays the sections out with contents, a search box and role filters
(`src/components/admin/UserGuide.tsx`). Editors and admins change it on the other tab, and
every save is kept under Versions.

The database copy is the guide. `src/lib/userGuide/sections.ts` is only the first edition,
which migration `20261204_031100_user_guide_content` loaded. **When a change alters what board
members see or do, update the guide in the same PR.**

1. Write the new or changed sections in markdown, keeping each section's `key`. Use headings,
   lists, bold and links. Indent nested bullets by 4 spaces, and only under a bullet: bullets
   under a numbered step come out as a separate list. Don't use tables.
2. Add a migration that calls `updateGuideSections(payload, [...], req)` from
   `src/lib/userGuide/update.ts`. A section with an existing key is replaced; a new key is
   inserted after the section named in `after`, or at the end. The board's own sections and
   order are left alone.
3. Sections for `maintainer` alone (`src/lib/userGuide/maintainer.ts`) show on the Website maintainer
   tab. Never reload `maintainer-holders`: the board fills it in with who holds each account.
4. Because replacing a section overwrites any rewording the board made to it, check its live
   text in the admin first and fold their changes in.

Also update `sections.ts` with the same text, so that a fresh database starts with the current
guide.

## Checks before merging

CI runs on every pull request: type check, lint, the migration check, and a full Worker build.
To run the same build locally without a Cloudflare account:

```sh
CLOUDFLARE_REMOTE_BINDINGS=false npx opennextjs-cloudflare build
npx wrangler dev --local       # serves the built Worker at http://localhost:8787 on the local database
```

**Always pass `--local` to `wrangler dev`.** The database and media bindings in `wrangler.jsonc`
are marked `"remote": true` so that production builds, migrations, and the seed reach the live
database. Without `--local`, `wrangler dev` would read and write the live database too.
(`npm run dev` is always local.)

### Running something against production from your machine

Needs `npx wrangler login` with access to the hall's account. Example — apply migrations:

```powershell
$env:CLOUDFLARE_ACCOUNT_ID='ce00c647d63be3f4c32067841fa63003'; $env:NODE_ENV='production'; $env:PAYLOAD_SECRET='ignore'
npx payload migrate
Remove-Item Env:NODE_ENV, Env:PAYLOAD_SECRET
```

## One-time Cloudflare setup

Done once, by a maintainer, with the hall's Cloudflare account (log in with an organizational
address, two-factor on, at least two board members as members of the account).

1. **Workers Paid plan** ($5/month): Workers & Pages → Plans. The admin panel exceeds the free
   plan's 10 ms CPU limit.
2. **Create the database and buckets** (after `npx wrangler login`):
   ```sh
   npx wrangler d1 create montague-common-hall          # copy the database_id into wrangler.jsonc
   npx wrangler r2 bucket create montague-common-hall-media
   npx wrangler r2 bucket create montague-common-hall-backups
   npx wrangler r2 bucket lifecycle add montague-common-hall-backups \
     "Delete database backups after a year" db/ --expire-days 365
   ```
3. **Worker secrets** (runtime values, never in the repo):
   ```sh
   npx wrangler secret put PAYLOAD_SECRET           # same value as the GitHub secret
   npx wrangler secret put TURNSTILE_SECRET_KEY
   npx wrangler secret put GOOGLE_CALENDAR_API_KEY
   npx wrangler secret put GIVEBUTTER_API_KEY       # adds mailing list signups to Givebutter
   ```
   Secrets can be set only after the first deploy has created the Worker; set them, then re-run
   the Deploy workflow.
4. **API token for GitHub**: My Profile → API Tokens → Create Token → "Edit Cloudflare Workers"
   template, then add **D1: Edit** and **Workers R2 Storage: Edit**. Scope it to the hall's account.
   The token belongs to whoever made it: if they're removed from the Cloudflare account, deploys
   stop. Make a new one first. (The nightly backup doesn't use it.)

## GitHub settings

Settings → Secrets and variables → Actions.

| Name | Kind | Value |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Secret | Token from step 4 above |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Cloudflare dashboard → Workers & Pages → Account ID |
| `PAYLOAD_SECRET` | Secret | Long random string; same as the Worker secret. Changing it logs everyone out. |
| `SITE_URL` | Variable | `https://montague-common-hall.<subdomain>.workers.dev` until cutover, then `https://montaguecommonhall.org` |
| `TURNSTILE_SITE_KEY` | Variable | Cloudflare → Turnstile → the site's **site key** (public) |
| `DEPLOY_ENABLED` | Variable | `true` once everything above exists. Until then, Deploy and Back up now skip. |

The Deploy job uses the `production` environment; GitHub creates it on first run. Add a
required reviewer there if you want a human to approve each deploy.

## Third-party keys

- **Turnstile** (spam protection): Cloudflare → Turnstile → Add site. Hostnames: the workers.dev
  address now, `montaguecommonhall.org` at cutover. Site key → GitHub variable; secret key →
  Worker secret.
- **Google Calendar**: in the hall's Google account, Google Cloud Console → new project →
  enable "Google Calendar API" → Credentials → API key, restricted to the Calendar API. → Worker
  secret. Then make the hall calendar public and paste its Calendar ID into
  `/admin` → Site settings → Calendar.
- **Givebutter**: Account ID and campaign code go into `/admin` → Site settings → Donations.
- **Website email**: Cloudflare dashboard → Compute → Email Service → **Email Sending** (not Email
  Routing, which would take incoming mail away from Google) → Onboard Domain →
  `mail.montaguecommonhall.org`. Cloudflare adds its own DNS records. The Worker uses the `EMAIL`
  binding in `wrangler.jsonc`, so there is no API key. Done 2026-12-03.

## Patched dependency: Payload password hashing

Cloudflare Workers refuse password hashing (PBKDF2) above 100,000 iterations, so
`auth.passwordHashIterations` in `src/payload.config.ts` is 100,000 rather than Payload's usual
600,000 (approved by the board in October 2026). **Don't remove it**: no one could sign in.

`patches/payload+3.94.2.patch` is for passwords saved before December 2026, when the site ran
Payload 3.90 with its own patch. They were made at 100,000 iterations but are labelled as 600,000
(`pbkdf2-sha256-v1:`). The patch checks them at 100,000, and Payload then re-saves each one with the
right label (`pbkdf2-sha256-100k-v1:`) when its owner signs in. `npm install` / `npm ci` re-apply
the patch automatically (`postinstall`).

When upgrading Payload:

- If the install fails with "patch-package: failed to apply", Payload changed that file. See whether
  the patch is still needed:
  `npx wrangler d1 execute montague-common-hall --remote --command "SELECT count(*) FROM users WHERE hash LIKE 'pbkdf2-sha256-v1:%'"`.
  At 0, delete it. Otherwise make the same change again, or those members must use "Forgot password?".
- Run `tests/int/passwordHash.int.spec.ts`. If it fails, don't deploy.
- Don't roll the site back to a version from before this change: anyone who has signed in since
  couldn't sign in until they used "Forgot password?".
- Create users through the admin panel, not `payload run` scripts, so hashing happens the same way.

Use long, unique passwords from a password manager; that matters far more than the iteration count.

## Logs

Cloudflare dashboard → Workers → `montague-common-hall` → Logs keeps a few days of what the site
logs: errors, and one "Daily job" line each morning (13:00 UTC) with what the morning job did. It
doesn't record each visit, because addresses can include renters' private checklist links and
password links.

## Photos

Visitors get smaller copies of uploaded photos from `/photos/<width>/<filename>` (`src/app/photos`).
Cloudflare Images makes each once (free up to 5,000 a month) and it's kept in the media bucket under
`sized/`, which is safe to empty. If a copy can't be made, the original is shown.

## Backups and restore

- **Nightly**: a small Worker of its own, `montague-common-hall-backup` (`backup/`), started by
  Cloudflare at 07:17 UTC. It writes the database to `db/db-YYYY-MM-DD.sql.gz` in the private bucket
  `montague-common-hall-backups`, and reads it back to check it. If it fails twice, it emails info@
  (`ALERT_TO` in `backup/wrangler.jsonc`). It needs no API token, and the website can't reach the
  backups. The Deploy workflow deploys it.
- **Is it running?** The newest file in the bucket's `db/` folder should have today's date (in UTC). Each
  run's result is in the Worker's logs.
- **Point in time**: D1 Time Travel can put the live database back to any minute in the last 30 days.
  Use this first; it's quick, and prints a bookmark for undoing it. Everything saved since that minute
  is lost: `npx wrangler d1 time-travel restore montague-common-hall --timestamp=<ISO time>`.
- **From a nightly backup** (the database was deleted, or the damage is over 30 days old): below.
- **Before a risky change**: GitHub → Actions → Back up now → Run workflow. It writes to the same
  places, over that day's nightly file. Backups are never workflow artifacts: the repo is public, and
  the database contains personal information.
- **Kept for a year**: a lifecycle rule on the bucket deletes files in `db/` after 365 days, so renters'
  and donors' details don't stay in old backups forever. The Privacy page says about a year, so change both
  together. The rule is set in Cloudflare, not in this repo:
  `npx wrangler r2 bucket lifecycle list montague-common-hall-backups`. To keep one backup longer, copy
  it to another folder in the bucket. `files/` is not affected.
- **Photos and PDFs**: both backups also copy new uploads to `files/` in the backups bucket
  (`scripts/backup-files.mjs`). Nothing is removed from there: files deleted on the site stay, and when
  one is replaced the earlier copy goes to `files-replaced/<date>/`. To erase a file for good, delete it
  in the admin and then from the backups bucket.

### Getting back a photo or PDF

- **One file**: Cloudflare dashboard → R2 → `montague-common-hall-backups` → `files/` → download it, then
  upload it again under Photos & files and choose it on the page that used it.
- **The whole media bucket was lost**: create it again if needed, then run
  `node scripts/backup-files.mjs --restore` with `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` set.
  It fills in what's missing and never overwrites a file that's there.

### Restoring a nightly backup

Tested December 2026, with a temporary database. The backup goes into a new database, so the old one is
left alone. `scripts/order-backup.mjs` is for backups from the Back up now workflow, and all those up to
December 10, 2026, which D1 otherwise refuses ("no such table: main.users"). It does no harm to others.

```sh
npx wrangler r2 object get montague-common-hall-backups/db/db-YYYY-MM-DD.sql.gz --file db.sql.gz --remote
gunzip db.sql.gz
node scripts/order-backup.mjs db.sql restore.sql
npx wrangler d1 create montague-common-hall-restored --update-config=false   # prints the new database_id
npx wrangler d1 execute montague-common-hall-restored --remote --file restore.sql
```

Then, in `wrangler.jsonc` and `backup/wrangler.jsonc`, change `database_id` to the new one
and leave `database_name` as it is: the workflows find the database by that name. Merge to `main`; the deploy applies any migrations newer than
the backup and moves the site over. Delete `db.sql` and `restore.sql` afterwards, and never commit them:
they hold personal information.

## Rolling back a bad deploy

Cloudflare dashboard → Workers → `montague-common-hall` → Deployments → pick the previous version →
Rollback. Or `npx wrangler rollback`. Then revert the commit on `main`. Rolling back code doesn't undo
a migration; if the migration was the problem, restore the database with Time Travel.

## Cutover checklist (moving montaguecommonhall.org)

The nameservers and mail moved to Cloudflare and Google in 2026. Only the website is left: the
domain still points at the old WebWorks site (`A 38.147.104.123`). Not before January 4, 2027.

1. Ask WebWorks to keep the old site running for 30 days, as a way back.
2. In Cloudflare DNS, delete the old `A @` and `CNAME www` records. Leave every mail record alone,
   and never turn on Email Routing: it would replace Google's mail records.
3. Attach `montaguecommonhall.org` and `www` to the Worker as custom domains, with `www` sent on to
   the main address.
4. Add the domain to the Turnstile hostnames, and turn on Always Use HTTPS.
5. Change the GitHub variable `SITE_URL` to `https://montaguecommonhall.org` and redeploy.
6. Check: the site loads over HTTPS; old addresses redirect (`/p/53/x` → `/rent`, and the printed QR
   code's `/p/62/Make-a-Donation` → `/donate`); board members can sign in; a test rental request
   arrives in `info@`; a Givebutter test gift works.
7. Submit `https://montaguecommonhall.org/sitemap.xml` in Google Search Console.
8. After 30 days, tell WebWorks they can retire the old site.

## Where things are in the code

| Path | What |
| --- | --- |
| `src/collections/`, `src/globals/` | Content model (what board members edit) |
| `src/access.ts` | Who can do what: editors vs admins |
| `src/app/(frontend)/` | Public pages; `actions.ts` handles the three forms |
| `src/lib/calendar.ts` | Google Calendar reading and date formatting (America/New_York) |
| `src/lib/email.ts`, `src/lib/turnstile.ts` | Form email (Cloudflare Email Sending) and spam check |
| `custom-worker.ts`, `src/lib/dailyJob.ts` | The Worker's entry: the site plus the morning Cron Trigger. The job's key is an HMAC of the day with `PAYLOAD_SECRET` (`src/lib/signedLinks.ts`), so no other secret is needed |
| `src/app/(frontend)/checklist/` | Renters' online checklist, at a private link signed with `PAYLOAD_SECRET`. Changing that secret changes every link (and signs everyone out) |
| `next.config.ts` | Redirects from old RocketFusion addresses |
| `src/seed/` | Starting content carried over from the old site |
| `archive/old-site/` | Files and photos downloaded from the old site, Oct 2026 |
