@AGENTS.md

# Montague Common Hall website

The website and rental admin of a volunteer-run community hall. [RUNBOOK.md](RUNBOOK.md) explains how
everything works; read the part you need before changing it.

## Who you're working with

The maintainer is a volunteer and may never have run a software project. Explain in plain words, say
what will happen before anything that's hard to undo, and don't assume they know Git, the terminal or
Cloudflare. Their guide is the **Website maintainer** tab of the User's guide
(`src/lib/userGuide/maintainer.ts`). The board members who use the admin aren't technical either.

## Private information

- This repository is **public**, and so are its pull requests and Actions logs. Never put renters',
  donors', members' or subscribers' details, contact exports, database exports or the lock box
  combination in it.
- Don't ask for passwords, keys or tokens in the conversation, and don't print them. The maintainer
  enters secrets themselves, in the dashboard or at the `wrangler secret put` prompt.
- When you query the live database, ask for counts and flags, not people's details.
- The lock box combination is only for schedulers and admins: never on public pages, or in the API for
  anyone else.
- If a form asks for something new, or people's details go to a new service, update the Privacy page
  (`/privacy`, under Pages) in the same change.
- The public calendar never shows renters' names. Private events are "Private event".
- The automatic Request received email goes to whatever address was typed into the form, so it must
  never repeat the renter's own words.

## The live site

- Merging to `main` deploys to the live site within minutes. Work on a branch and open a pull request.
  When the maintainer wants it live, use `gh pr merge --auto --merge`: it merges once the `check` job
  passes. Say that this will publish it.
- `npm run dev` uses a local database. `npm run preview`, and production builds without
  `CLOUDFLARE_REMOTE_BINDINGS=false`, connect to the **live** one.
- Change the live database only through migrations, which run in the Deploy workflow. Run the Back up
  now workflow first if one changes or removes data.
- Never turn on Cloudflare **Email Routing**, or touch the mail records: the hall's mail is at Google.
- The live site sends real email. Test forms and rentals locally.

## Database traps

- **At most 50 columns in a collection's main table.** Payload sends every column twice and D1 allows
  100 values a query; past that, every save fails. Rentals is full: use a JSON field, an array or a
  `hasMany` field. `tests/int/rentalColumns.int.spec.ts` guards this.
- **Never let a migration rebuild a table** (`CREATE TABLE __new_…`, then `DROP TABLE`). On D1 it can
  delete the rows of every table that points at it. See RUNBOOK.md, "Changing the content model".
- Generated `ADD … REFERENCES` has no `ON DELETE`: add `ON DELETE set null` by hand. `ADD … NOT NULL`
  needs a default. Replace a generated `down()` that rebuilds tables with an empty one.
- `payload migrate:create` waits for an answer when fields are both added and removed. Make two
  migrations instead.

## Every change

- If it alters what board members see or do, update the User's guide in the same pull request, with a
  migration (RUNBOOK.md, "The User's guide"). Check first whether the board has reworded the section.
  Never reload `maintainer-holders`: the board fills it in.
- Run `npm run typecheck`, `npm run lint` and `npx vitest run --exclude tests/int/api.int.spec.ts` (that
  file, from Payload's template, doesn't load here). On Windows, run the tests from PowerShell. Look at
  visible changes in a browser, at phone width too.
- Read RUNBOOK.md, "Patched dependency", before updating Payload. A mistake locks everyone out.
- If the maintainer decides something that should last, write it here or in RUNBOOK.md. Claude's own
  saved memory stays on one person's computer.
