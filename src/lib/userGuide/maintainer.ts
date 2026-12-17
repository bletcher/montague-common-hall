/**
 * The User's guide's Website maintainer tab: for whoever takes over looking after the website with
 * VS Code and Claude, and may never have run a software project.
 *
 * This file is public, so no names, phone numbers or private addresses. The board fills in who
 * holds each account in the admin ('maintainer-holders'): never load that section again in a
 * migration, or what they wrote is lost.
 *
 * Lines starting with > are messages to type to Claude.
 */

import type { GuideSection } from './sections'

export const MAINTAINER_SECTIONS: GuideSection[] = [
  {
    key: 'maintainer-start',
    title: 'Start here: what the maintainer does',
    audience: ['maintainer'],
    markdown: `This tab is for whoever looks after the website itself: how it works and looks, as opposed to the words and photos on it. You don't need to know how to program. You describe what you want in plain English, and **Claude**, an AI assistant, makes the change. Your job is to ask clearly, check the result, and keep the accounts in order.

Set aside an afternoon for the setup: do **Step 1**, **Step 2** and **Step 3** below, in order. If you can, do them while the last maintainer is still around.

### What doesn't need you

Most changes don't involve the maintainer at all. Page text, photos, rates, the emails to renters, site settings and board members are all changed by the board here in the admin. If someone asks you for one of those, show them the part of this guide that covers it.

You're needed when the website should **do** or **look** different: a new question on the rental form, a different layout, a page added to the top menu, something broken.

### How a change reaches the website

1. You tell Claude what you want, in **VS Code**, a program on your computer.
2. Claude changes the project's files on your computer. Nobody else sees this yet.
3. You look at the result on your own computer, and ask for adjustments.
4. When you're happy, Claude sends the change to **GitHub** as a **pull request**: a proposed change.
5. GitHub checks it automatically. If the checks pass, it's added to the project and put on the live website. That usually takes 5 to 10 minutes.

### Words you'll meet

- **Project** or **repository** (repo): the folder of files that makes the website, with its whole history. GitHub keeps the main copy; you work on a copy on your computer.
- **Commit**: a saved step in that history, with a note saying what changed.
- **Branch**: a separate line of work, so unfinished changes don't touch the main copy, which is called **main**.
- **Pull request** (PR): a proposal to add a branch to main.
- **Merge**: adding it. Merging to main puts the change on the live website.
- **Deploy**: putting a new version on the live website. It happens by itself after a merge.
- **Database**: where the content is kept: pages, rentals, board members, the mailing list. It's separate from the project's files.
- **Migration**: a file that changes the database, such as adding a place to keep a new answer. Claude writes these when they're needed.
- **Terminal**: a window where you type commands. Claude uses it for you; you'll need it yourself only once or twice.`,
  },
  {
    key: 'maintainer-accounts',
    title: 'Step 1: Get your accounts and access',
    audience: ['maintainer'],
    markdown: `Use your own account wherever you can, not someone else's sign-in, and turn on two-step sign-in (also called 2FA) on each. A password manager helps.

### To start

- **The website's admin**: an admin adds you under **Admin → Board members**, with **Admin** ticked.
- **GitHub** (github.com), which holds the project: create a free account and tell the current maintainer your username. They open the project on GitHub, go to **Settings → Collaborators** and add you. Accept the invitation that arrives by email.
- **Claude** (claude.ai): you need a paid plan. The free plan doesn't include Claude Code, the part that works on projects. Pro is a sensible place to start. Prices are at [claude.com/pricing](https://claude.com/pricing). Ask the board whether the hall pays.
- **Cloudflare** (dash.cloudflare.com), which runs the website, its database, its storage, its email sending and the domain's settings: create an account and confirm your email address. The current maintainer opens the hall's account, goes to **Members → Invite members** and invites you. Someone taking over fully needs **Super Administrator**.

### To take over fully

You won't need these on the first day, but someone at the hall must always be able to get into each one:

- **Google Workspace**: the admin@ account, which runs the hall's email and owns the hall calendar.
- **Google Cloud**: the project that holds the key the website uses to read the calendar.
- **Namecheap**: where the name montaguecommonhall.org is registered. Its renewal date is in February. If it lapses, the website and the hall's email both stop.
- **Givebutter**: donations and the newsletter.
- **Zeffy**: rent paid online. The website only links to it; the link is in **Site settings → Rentals**.

The people who hold each account are listed under **Who holds each account**, at the end of this tab. Never write passwords there.`,
  },
  {
    key: 'maintainer-setup',
    title: 'Step 2: Set up your computer',
    audience: ['maintainer'],
    markdown: `This works on Windows or a Mac. You do it once.

### Install four programs

Download each from its own website and accept the suggested options:

1. **Visual Studio Code** (VS Code), where you'll work: [code.visualstudio.com](https://code.visualstudio.com)
2. **Git**, which keeps the project's history: [git-scm.com/downloads](https://git-scm.com/downloads). A Mac may offer you Apple's "command line developer tools" instead, the first time Git is needed. Accept them; they include Git.
3. **Node.js**, which runs the website on your computer: [nodejs.org](https://nodejs.org). Choose the version marked **LTS**.
4. **GitHub CLI**, which lets Claude send changes to GitHub: [cli.github.com](https://cli.github.com)

Then restart your computer, so the programs can find each other.

### Copy the project to your computer

1. Make a folder for it, such as one called **dev** in your home folder. Don't use a folder that OneDrive, iCloud or Dropbox copies: the project has tens of thousands of small files, and syncing them causes trouble.
2. Open VS Code. Press **Ctrl+Shift+P** (**Cmd+Shift+P** on a Mac), type **Git: Clone** and press Enter.
3. Paste this address and press Enter: https://github.com/bletcher/montague-common-hall
4. Choose the folder you made. When VS Code asks, click **Open**, and then **Yes, I trust the authors**.

From then on, open the project in VS Code with **File → Open Recent**.

### Add Claude to VS Code

1. Click the **Extensions** icon on the left edge of VS Code (it looks like small squares).
2. Search for **Claude Code**. Choose the one made by **Anthropic** and click **Install**.
3. Open any file from the list on the left, such as **README.md**. Click the Claude icon, an orange starburst, at the top right. Claude opens beside the file.
4. Sign in with **Claude.ai subscription**, and finish in your browser.
5. At the bottom of the box where you type is the name of the **mode** Claude is in. Click it and choose **Manual** while you're learning: Claude then asks before it changes files or runs most commands.

### Sign in to GitHub in the terminal

1. In VS Code's menu, choose **Terminal → New Terminal**. A panel opens at the bottom.
2. Type **gh auth login** and press Enter.
3. Use the arrow keys and Enter to choose **GitHub.com**, then **HTTPS**, then **Yes**, then **Login with a web browser**. It shows a code to type into the page that opens.

### Let Claude do the rest

Paste this to Claude:

> I'm the new maintainer of this website and I've never run a software project. Read CLAUDE.md and RUNBOOK.md. Check that Git, Node and the GitHub CLI are installed and that I'm signed in to GitHub, and help me set my name and email for Git. Then set the project up to run on this computer. Explain each step in plain words.

It will ask permission along the way. The first setup takes several minutes. Then:

> Start the website on this computer and tell me how to open it.

Open **http://localhost:3000** in your browser. That's a private copy of the website that only you can see. Its admin is at **http://localhost:3000/admin**: the email is **admin@localhost.test** and the password is **local-dev-only**. It has starting content rather than the live site's, so the words and photos will look different, and it has no real renters or members. Nothing you change in it reaches the live website.

If something doesn't work, paste the whole error message to Claude, or a screenshot of it, and ask what to do.`,
  },
  {
    key: 'maintainer-first-change',
    title: 'Step 3: Make a small practice change',
    audience: ['maintainer'],
    markdown: `Go through the whole path once with something harmless, ideally while the last maintainer can help.

**1. Start a new conversation with Claude, and ask for the newest version:**

> Get the latest version of the project, then start the website on this computer.

**2. Ask for something small.** For example:

> In the README file, add a line saying the website is looked after by the hall's volunteer maintainer. Show me the change, but don't send it to GitHub yet.

**3. Read what Claude shows you.** Removed lines are red and added lines are green. Ask about anything you don't understand.

**4. When you're happy, send it:**

> That looks right. Open a pull request and set it to merge when the checks pass. Tell me when it's live.

**5. Watch it on GitHub.** Open the project, click **Pull requests**, then your change (once it has merged, it's under **Closed**). A yellow dot means the checks are running, a green tick means they passed, and a red cross means something failed. The **Actions** tab shows the **Deploy** that follows.

**6. Look at the live website** and check that it still works.

A change to the README doesn't show on the website, which is what makes this a safe first try. The next one can be something visitors see.`,
  },
  {
    key: 'maintainer-claude',
    title: 'Working with Claude',
    audience: ['maintainer'],
    markdown: `### Asking well

- Say **what you want and why**, as you would to a helpful person who can't see your screen: "Renters keep missing the cleanup question on the Request a date page. Make it stand out more."
- Say **where**: the page's name or address, and whether you mean the public website or the admin.
- **Show it.** Paste a screenshot into the message box, or click **+** and attach a file. Cover names, phone numbers and emails first.
- Do **one thing at a time**, and start a new conversation for each new subject. Click the Claude icon on VS Code's left edge to see your past conversations.
- If you don't follow something, say so: "Explain that without technical words."

### A routine for each change

1. Ask for the latest version of the project first.
2. For anything bigger than a small fix, choose **Plan** mode (click the mode's name under the message box). Claude then looks into it and writes a plan, and changes nothing until you approve it.
3. Ask to see it before it goes live: "Show me on this computer first." Look at it in a narrow window too, since many visitors use phones.
4. Ask "What could go wrong with this? What haven't you tested?"
5. Say when it should go live.
6. Check the live website afterwards.

Pick a quiet time for big changes, not the day of an event or a fundraiser.

### Giving permission

In **Manual** mode, Claude stops to ask before it acts. Read what it wants to do. If you aren't sure, say no and ask what it does and whether it can be undone. Once you're comfortable, **Accept edits** and **Auto** ask less often. Don't use **Bypass permissions**.

Be most careful with anything that mentions **delete**, **remote** (the live website's data), **force**, **secret** or **DNS**.

### Undoing

- **Not sent to GitHub yet**: say "Undo that change." Or point at the message you sent before it, click its curved arrow, and choose **Rewind code to here**.
- **Already live**: say "Undo the last change on the live website." Claude makes a new change that reverses it.

### What Claude knows

Claude makes mistakes, and can sound sure when it's wrong. Check what matters yourself.

It doesn't remember the last maintainer's conversations: those stay on their computer. What it needs to know about this project is written in two files that come with it, **CLAUDE.md** (rules to follow) and **RUNBOOK.md** (how everything works). When you decide something that should last, say "Add that to CLAUDE.md."`,
  },
  {
    key: 'maintainer-rules',
    title: 'Rules that protect the hall',
    audience: ['maintainer'],
    markdown: `These are in Claude's instructions too, but you're the one who can stop a mistake.

- **The project is public.** Anyone can read its files, pull requests and history on GitHub, even after something is deleted. Never put renters', donors' or members' names, emails or phone numbers in it, or the lock box combination.
- **Never type passwords or keys into a conversation with Claude.** When a key has to be set, Claude can tell you where to enter it yourself.
- **Never turn on Email Routing in Cloudflare.** It would take over the hall's incoming mail from Google.
- **Don't change or delete mail records in Cloudflare's DNS settings** (MX, or TXT records for SPF, DKIM or DMARC). The hall's email depends on them.
- **Practice on your own computer**, not on real rentals or real people's records. The live website sends real emails.
- **Change the live database only through the normal route**: a change merged on GitHub. If Claude suggests changing live data directly, ask why, and run a backup first: on GitHub, **Actions → Back up now → Run workflow**.
- **Renters' names never go on the public calendar.** Private events show as "Private event".
- **Keep this guide up to date.** When a change alters what board members see or do, ask Claude to update the guide in the same pull request.`,
  },
  {
    key: 'maintainer-routine',
    title: 'Regular jobs',
    audience: ['maintainer'],
    markdown: `The website mostly runs by itself. Allow about half an hour a month.

### Every month

**Check that the backups are running.** In Cloudflare, open the hall's account, then **R2** (file storage), then **montague-common-hall-backups**, then the **db** folder. There's one file for each day, with the date in its name, and the newest should be from last night. If a backup fails, the website emails info@, but look yourself too. Cloudflare deletes database backups after a year, so it's normal for older ones to be gone.

**Look at the website** as a visitor would, on a phone: the home page, the calendar, Rent the Hall and Donate.

**Ask Claude for a check-up:**

> Do the monthly check: are the nightly backups and the last deploy fine, are there errors in the website's logs, and are there important security updates? Tell me what you find before you change anything.

Claude may need you to sign in to Cloudflare for this. It can start the sign-in, and you finish it in your browser.

### Every few months

- **Install updates.** Ask Claude to install security updates and test them on your computer first. Take extra care with **Payload**, the system behind the admin: a mistake there could stop everyone signing in. Have Claude follow "Patched dependency" in RUNBOOK.md, and sign in to the live admin yourself straight afterwards.
- **Remove access** for people who have left, under **Admin → Board members** and in the accounts in Step 1.

### Every year

- **In January**, check that **Who holds each account** is right, and that at least two people can get into each one.
- **Before February**, check in Namecheap that montaguecommonhall.org is set to renew and that the payment card hasn't expired. Check the card in Cloudflare too.
- **Once a year**, ask Claude to test restoring a backup into a temporary copy, following RUNBOOK.md, and to delete the copy afterwards.`,
  },
  {
    key: 'maintainer-trouble',
    title: 'When something goes wrong',
    audience: ['maintainer'],
    markdown: `Take your time: the content is backed up every night, and earlier versions of the website can be brought back.

### First, find out what's wrong

- Does it happen on another device, or in a private browser window? If not, it may be one person's browser.
- Did it start after a change? Look at the latest entries under **Actions** on GitHub.
- Is Cloudflare itself having trouble? See [cloudflarestatus.com](https://www.cloudflarestatus.com).

Then tell Claude what you see, when it started, and the page's address, with a screenshot.

### Common problems

- **The website broke just after a change**: ask Claude to undo it. If you can't wait, open **Workers** in Cloudflare, then **montague-common-hall → Deployments**, and choose **Rollback** on the version before. Don't do that if the change updated the database or Payload, unless Claude has checked that it's safe. Afterwards, have Claude undo the change on GitHub too, or it will come back with the next deploy.
- **A pull request has a red cross**: that change hasn't reached the website. Say: "The checks failed on my pull request. Find out why and fix it."
- **A deploy failed**: the website usually keeps running the version before. Ask Claude to look at the failed Deploy. Sometimes running it again is all it needs.
- **Content was deleted or overwritten**: for pages and this guide, look under **Versions** in the admin first. For anything else, ask Claude about restoring it. The whole database can go back to any minute in the last 30 days, but everything saved since then is lost, so it's a last resort.
- **A photo or PDF was deleted**: if it was on the website overnight, it's in the backups. RUNBOOK.md says how to get it back.
- **A board member can't sign in**: try **Forgot password?** first. If nobody can sign in, it's the website: look at what changed last.
- **Emails from the website aren't arriving**: check spam, then look at **Email Sending** in Cloudflare.
- **The calendar is empty on the website**: check that the events are in admin@'s Google Calendar, and that the calendar is still public.
- **Something private was made public**: take it down, tell the board, and ask Claude how to remove it completely. If it was a password or key, replace it straight away. Deleting it isn't enough.

### If Claude can't fix it

The website is built with widely used tools (Next.js, Payload and Cloudflare Workers). A web developer who knows them can start from RUNBOOK.md. The website keeps running in the meantime, so there's time to find someone.`,
  },
  {
    key: 'maintainer-handover',
    title: 'Handing over to the next maintainer',
    audience: ['maintainer'],
    markdown: `For the person leaving. Allow a few weeks in which you both have access.

**1. Bring Who holds each account up to date.**

**2. Give the new maintainer access** to everything in Step 1, and be there while they do Steps 2 and 3.

**3. Finish or close any open pull requests**, and tell them about anything half done or promised to the board.

**4. Pass on what Claude has learned.** Its notes are saved on your computer, and the new person won't get them:

> I'm handing this project to someone else. Look through your saved memory for this project, and add anything the next maintainer's Claude will need to CLAUDE.md or RUNBOOK.md. The project is public, so leave out names, contact details and anything private.

**5. Move the project on GitHub**, if it's in your personal account: **Settings → General → Transfer ownership**. A free GitHub **organization** belonging to the hall, with at least two owners, is better than another personal account, because it won't have to move again. The project's saved keys move with it. Afterwards, ask Claude to check that deploys still work, and to correct the project's address in this guide.

**6. Replace the Cloudflare key that GitHub uses.** It belongs to the person who made it, so changes stop reaching the website if that person is removed from Cloudflare. The new maintainer makes their own, following "API token for GitHub" in RUNBOOK.md, and saves it on GitHub as CLOUDFLARE_API_TOKEN. Then run **Back up now** and **Deploy** from the **Actions** tab, and check that both get a green tick.

**7. Change who pays**, and which email address gets notices, in Cloudflare and Namecheap.

**8. Only then remove your own access.**`,
  },
  {
    key: 'maintainer-holders',
    title: 'Who holds each account',
    audience: ['maintainer'],
    markdown: `Editors and admins: fill this in on the **Change the guide** tab, and keep it current. Every board member can read it, so **never put passwords here**. Aim for two people on each.

- **Website maintainer**: (name)
- **Backup person for the website**: (name)
- **GitHub, owner of the project**: (name)
- **Cloudflare, Super Administrators**: (names)
- **Cloudflare, who pays**: (name)
- **Cloudflare key used by GitHub, made by**: (name)
- **Namecheap, the domain name**: (names), paid until (date)
- **Google Workspace, admin@**: (names)
- **Google Cloud, the calendar key**: (which account)
- **Givebutter**: (names)
- **Zeffy**: (names)
- **Claude plan, who pays**: (name)
- **Where the passwords are kept**: (for example, the hall's password manager, and who can open it)`,
  },
]
