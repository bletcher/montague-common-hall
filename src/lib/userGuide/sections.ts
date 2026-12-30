/**
 * The first edition of the board's User's guide (Board → User's guide in the admin).
 *
 * After it is loaded, the guide lives in the database and the board edits it in the admin. When
 * the website changes, a migration updates the matching sections by key with
 * `updateGuideSections` (see RUNBOOK.md, "The User's guide"). Write for board members, not
 * developers: plain words, the names of buttons as they appear on screen.
 *
 * Markdown: headings (###), lists, **bold**, [links](/admin/...). No tables (the editor has none).
 */

import type { Audience } from './audiences'
import { MAINTAINER_SECTIONS } from './maintainer'

export type GuideSection = {
  /** Stable name for code updates. Never change one once it is published. */
  key: string
  title: string
  audience: Audience[]
  markdown: string
}

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    key: 'getting-started',
    title: 'Getting started',
    audience: ['everyone'],
    markdown: `This guide explains how the board runs the website and the hall's rentals. Use the buttons above to show only the parts for your role, or search for a word.

### Signing in

- Click **Board login** at the bottom of any page on the website, or go to the website address followed by **/admin**.
- **New here?** When an admin adds you, you get an email from website@mail.montaguecommonhall.org with a link to choose your own password. It works for 7 days. If it has stopped working, use **Forgot password?** (below) to get a new one.
- Sign in with your email address and the password you chose.
- To change your password, name or email, open your account: the round icon at the top right of every admin page. Then click **Save**.
- Forgot your password? Click **Forgot password?** on the sign-in page and enter your email. You'll get an email from website@mail.montaguecommonhall.org with a link to choose a new password. The link works for an hour. No email after a few minutes? Check your spam folder, or ask an admin to email you a new link.
- To sign out, or to sign in as someone else, click **Log out** on your account page. That page also says who you're signed in as.
- On a computer other people use, log out when you finish, and don't let the browser save your password.

### Finding your way around

The menu on the left has four groups:

- **Inbox**: what arrives from the website: Rentals, Messages and Mailing list signups.
- **Content**: what visitors see: the Home page, Pages, Photos & files, and Rental rates & FAQ.
- **Board**: the shared To-do list and this guide.
- **Admin**: Board members and Site settings.

The **dashboard** (the first page after you sign in, or click the logo at the top left) shows the Rentals panel and the To-do list.

### Saving

Nothing changes until you click **Save**, or **Publish changes** on pages. If you try to leave a page with unsaved changes, the admin warns you first.`,
  },
  {
    key: 'roles',
    title: 'Who can do what',
    audience: ['everyone'],
    markdown: `Each board member has tick boxes for their roles, set by an admin under **Admin → Board members**. A member can have several.

- **No role ticked**: can sign in, see everything, use the To-do list, add board notes to rentals, and change their own account.
- **Editor**: the website's content: pages, the home page, photos and files, contact messages, the mailing list, and this guide.
- **Scheduler**: rentals. Gets an email for each new rental request, replies to renters, holds dates, puts rentals on the calendar, records paperwork, and sends the lock box combination. Schedulers can see and change the lock box combination, the attendance limit and the alcohol policy, under **Admin → Site settings → Rentals**. Schedulers are also in the Schedulers group in Google Workspace; changing the tick puts a reminder on the To-do list to change the group too.
- **Treasurer**: records the rent and deposit on each rental, settles deposits, and sees the income summary on the dashboard.
- **Admin**: everything, including Site settings, the rental rates, and adding or removing board members. At least one board member must always be an admin.

**Hall checker** isn't a role to tick. Any board member can be put on **Board → Hall checker duty** for a month; while they're on it, they check the hall after that month's events and record it in step 7 of the rental. For their part of this guide, click **Hall checkers** at the top.

**Website maintainer** isn't a role either. It's whoever looks after the website's code and accounts. Their part of this guide is on the **Website maintainer** tab.`,
  },
  {
    key: 'dashboard',
    title: 'The dashboard',
    audience: ['everyone'],
    markdown: `### The Rentals panel

The Rentals panel lists every rental that needs something done, in coloured groups:

- **Take off the calendar**: rentals that were withdrawn or declined but are still on the Google Calendar, so the website's calendar still shows them. Delete the entry in Google Calendar (see **Changing your mind** under Rentals).
- **Check the rent**: the amount that came in isn't the agreed rent. Each one says how much too little or too much. Only schedulers, the treasurer and admins see this group.
- **Needs a reply**: new requests, oldest first. Someone should answer within a day or two.
- **Waiting to hear back**: the renter has been told the date is free; waiting for them to say yes.
- **Waiting on paperwork**: the date is held. Ticks show whether the agreement, the rent and the deposit check have arrived.
- **Coming up (next 30 days)**: confirmed rentals. Ticks show whether each is on the Google Calendar and whether the Before your event email has been sent.
- **After the event**: ticks show whether the key is back, the checklist is in, the hall has been checked, and the deposit is settled.

A request whose time overlaps something already on the hall calendar is marked **Clashes with something on the hall calendar**.

Each rental is listed by its event title, with the renter and the kind of event under it. It also shows the last email noted as sent to the renter, such as "Date available sent Dec 8", so no one sends it twice.

Click a rental to open it, or **All rentals** to see the full list. Schedulers, the treasurer and admins also see a summary of the last 12 months: the number of rentals, the rent received, and the deposit checks being held.

Confirmed rentals whose date has passed move to **After the event** by themselves, each morning and whenever the dashboard is opened.

### The To-do list

The board's shared list. Type in **Add a task** and click **Add**. Tick a task to mark it done.

To give a task an owner, a due date or notes, or to see finished tasks, open **Board → To-do list**.

### Suggestions

Ideas for changing the website, from any board member, with the newest open ones listed. Type one in **Suggest a change to the website** and click **Suggest**. See **Suggestions** in this guide.

Everything else (pages, photos, messages and the rest) is in the menu on the left.`,
  },
  {
    key: 'suggestions',
    title: 'Suggestions',
    audience: ['everyone'],
    markdown: `**Board → Suggestions** is where any board member can suggest a change to the website, and where the board talks it over. It's separate from the To-do list, which holds the jobs that have been agreed.

### Making a suggestion

On the dashboard, type it in a few words in **Suggest a change to the website** and click **Suggest**. (Or click **Create New** in Board → Suggestions.) On the page that opens, fill in **Where on the site** and, under **Details**, what you saw and what you'd like instead. Then click **Save**.

Your name goes in **Suggested by** by itself. You can change the wording of your own suggestions, or delete them. Admins can change or delete any suggestion.

Please describe what you see rather than adding screenshots: uploaded pictures go into Photos & files, which the public can open.

### Discussing a suggestion

Open the suggestion, write in **Discussion** at the bottom, and click **Add comment**. Your comment is saved straight away, with your name and the time; there's no need to click Save. You can delete your own comments.

### What happens next

Admins set each suggestion's **Status**:

- **Open**: new, or still being discussed.
- **On the to-do list**: agreed. Saving adds a to-do with the same title, linked to the suggestion.
- **Done**: set by itself when that to-do is ticked off.
- **Not doing**: the board decided against it.

In Board → Suggestions, click a column heading to sort, or use **Filters** to show only the open ones, say.`,
  },
  {
    key: 'rentals-overview',
    title: 'Rentals: how a rental moves along',
    audience: ['scheduler', 'treasurer'],
    markdown: `Every rental is a record under **Inbox → Rentals**, from the request to the returned deposit. Each is listed by its **event title**, the name the renter gave the event (older rentals were given one from the kind of event and who it's for; change it under **Details** if you like). The list also shows the renter, the kind of event, the date and the stage, and the search box finds rentals by title, renter, group or email. Open one and it shows, from the top:

- **The booking at a glance**: the date, the hall and event times, the kind of event, what the renter asked for, and the rent and deposit.
- **Seven numbered steps**, like the steps of the Request a date form. The step the rental has reached is open and shaded, with its number filled in. Finished steps have a tick and fold away to one line. Click any step to open or close it.
- **Board notes**, for anything the board should know. Any board member can add them, and renters never see them.
- **Details**, at the bottom: everything the renter sent, and the agreed date, times and rent, to change if you need to.

The steps are:

1. **Check the date and reply**: see what's on the hall calendar that day, read the request, and reply to the renter.
2. **Hold the date when they say yes**.
3. **Put the hold on the calendar**.
4. **Collect the agreement, rent and deposit**.
5. **Lock box combination or key**: a week or so before the event, send the Before your event email.
6. **Checklist and key**: the renter's online checklist, and the key.
7. **Check the hall and settle the deposit**: the hall checker looks over the hall the morning after the event, then the treasurer or a scheduler settles the deposit.

Beside the current step, a label says whose move it is:

- **Your turn**: something for you to do. The step is shaded pink, with its number in red.
- **Waiting for the renter**: nothing to do until they answer or their paperwork arrives. The step is shaded green.
- **Not yet**: the step's time hasn't come, such as the lock box email before the week of the event.

The buttons in the steps fill in the rental for you. When a step has changes that aren't saved yet, it says so and shows a **Save** button, even if you've closed the step. Click it to keep the change, and the rental moves on to the next step by itself. **Save** keeps every change on the page, whichever step you click it in.

### Who handles each step

Each step has a small **Handled by** choice at the right of its heading, so different schedulers can take different steps. When you open a rental, the step it's at shows your name if no one was chosen yet, and your name is kept the next time you click **Save**. To leave the step to someone else, choose them (or **Nobody yet**) before you save. Whoever does a step is also filled in by itself (for example, the scheduler who sends the Date available reply), unless someone was already chosen. You can also choose someone ahead of time, such as whoever will send the lock box email. Step 7 falls to whoever is on hall checker duty for the event's month (it shows **On duty:** and their names) unless you choose someone else. On the dashboard, each rental shows who's handling its current step.

### Changing your mind

- **The renter withdrew, or we said no**: click that link under the booking, then **Save**. The page then says **Declined or withdrawn**, with a **Take it up again** link if things change.
- **It was already on the calendar?** The website can't delete Google Calendar entries itself. A declined rental that's still marked as on the calendar shows a yellow box: click **Open the calendar on** (the date), click the entry in Google Calendar and delete it. Then click **It's off the calendar** and **Save**. Until then it's listed under **Take off the calendar** on the dashboard.
- **Pressed a button by mistake?** A finished step 1 or 2 has a link to move the rental back to it. The paperwork and after-the-event steps follow their boxes, so clearing a date or unticking a box moves the rental back by itself.

Each scheduler gets an email when a new request arrives (if no one is ticked as a scheduler, it goes to the site's notification address). The renter gets an email copy of what they sent.`,
  },
  {
    key: 'rentals-form',
    title: 'Rentals: what renters fill in',
    audience: ['scheduler'],
    markdown: `The **Request a date** page has the form renters fill in. The Rent the Hall and Contact pages link to it. It asks, in four steps:

1. **Their event**: a title for it (required, such as "Winter Contra Dance" or "Sam's 40th birthday"), the type of event, and whether it's **private or public**. It starts at private. Private events show as "Private event" on the public calendar, without the renter's name or the event's title. For a **public** event the form also asks, in a box marked as going on the public calendar, for a few words **about the event** and whether they'll **sell tickets**. If they will, it asks the ticket price and a web address where people can buy them.
2. **By the hour or full day**. A full day is **8 am to 11 pm**, with no loud music or noise after 10 pm. It uses the full-day rate and needs no times.
3. **The date**. When they pick a date, the form lists what's already on the hall calendar that day and marks anything that overlaps.
4. **The times**. They give when the event starts and ends (in 15-minute steps), and how long they need before it to set up and after it to clean up: half an hour each unless they change it. Cleanup can't be less than half an hour. The form works out when they arrive and leave, and shows the setup, the event and the cleanup on a bar. The rent covers the whole time, from arriving to leaving.

They also say which spaces they need and the expected attendance (no more than the limit in **Site settings → Rentals**, 120 to start with), and answer two No/Yes questions: whether they'll use the PA system and whether alcohol will be served. Both start at **No**. If they answer **Yes** to alcohol, the form shows the alcohol policy, and the automatic email they get after sending the form includes it. The form shows an estimate of the rent as they go. A phone number is required. The last box, **Notes for the board**, is for questions and anything the board should know; only the board sees it.

The title is under **Details → What the renter asked for → Event title**, where you can change it. It's also in the subject of the alert email. The automatic email the renter gets doesn't repeat it, since that email goes to whatever address was typed.

On the rental, what they wrote for the calendar and the tickets are under **Details → What the renter asked for → For the public calendar**, where you can tidy them. Step 1 shows them under what they wrote.

On the rental, **Arrive (setup)** and **Leave (after cleanup)** are the whole booking; **Event starts** and **Event ends** are the event itself.`,
  },
  {
    key: 'rentals-reply',
    title: 'Rentals: answering a new request',
    audience: ['scheduler'],
    markdown: `1. Open the request from the link in the alert email, or from **Needs a reply** on the dashboard. It opens at step 1, **Check the date and reply**.
2. The first box in the step says what's on the hall calendar that day: nothing, other things that don't overlap, or something that **overlaps** the requested times (marked with a red bar). It's checked when the request arrives and again whenever the date or times change. If it says the calendar couldn't be checked, look at the hall calendar yourself.
3. Read the booking at the top of the page, and what the renter wrote, which is shown in the step.
4. If the date is free, click **Draft in Gmail** next to **Date available**. If it isn't, use **Date taken**. Google asks for the hall's info@ account first: choose it, or sign in to it if asked.
5. Gmail opens a new message to the renter, already written: the date, the hours, the rent and the deposit, then three steps for the renter, with the links to the rental agreement and to paying online, where to bring or mail checks, and the renter checklist to read ahead. They can return the signed agreement by replying with a photo or PDF. For a full day it gives the hours (8 am to 11 pm) and the noise rule, and if the renter said alcohol will be served it includes the alcohol policy. Change anything you like. (The wording of all these emails is under **Content → Rental emails**; see "Rentals: changing the emails to renters".) **Check that the From line shows info@ before you send.**
6. Back on the rental, it asks **Did you send it?** Once you've sent the email, click **Yes, it's sent**. (Click **Not yet** if you didn't.) Then click **Save** in the step. **Date available** marks the rental as replied and moves it on to step 2. **Date taken** marks it as declined.

Each reply then shows **Sent** with the date and who sent it, and step 2 says whether the Date available email has gone, so no one sends it twice. The dashboard shows it too.

**Copy**, next to **Draft in Gmail**, puts the same reply on your clipboard instead, to paste into any email.

To change the times, or set the rent by hand, before you reply: click **Details** in the step (or **Change the date, times, rent or request** under the booking), make the change and save first, so the reply includes it.`,
  },
  {
    key: 'rentals-hold',
    title: 'Rentals: holding the date and adding it to the calendar',
    audience: ['scheduler'],
    markdown: `Step 2, **Hold the date when they say yes**, waits for the renter to answer your reply.

1. If they've changed the date or times, open **Details → Date, times and rent** and change them first. Times are 24-hour, e.g. 14:00 for 2 pm. **Hall from** and **Hall until** are the whole booking, including setup and cleanup; **Event starts** and **Event ends** are the event itself. The rent and the calendar check update when you save.
2. Click **They said yes: hold the date**, then **Save**. If they've changed their mind, click **They said no** and save instead: the rental is marked as declined or withdrawn.
3. The rental moves on to step 3, **Put the hold on the calendar**. Click **Add to Google Calendar**. Google asks for the hall calendar's account (admin@): choose it, or sign in to it if asked. Check that the account shown at the top right of Google Calendar is admin@.
4. The event is filled in: the title, the times, and the hall's address. **Nothing is added until you click Save in Google Calendar.**
5. Clicking the button also ticked **Added to the Google Calendar** on the rental. That tick is only a record; it doesn't add anything itself. Click **Save** on the rental to keep it, and the rental moves on to step 4.

### About the calendar entry

- Private events are titled **Private event**, whatever the renter called them. Never put a renter's name in a title, because the calendar is public. Public events are titled with the **event title** the renter gave (in **Details → Event title**): check it reads well on a public calendar before you click **Add to Google Calendar**.
- While the date is held, the title ends in **(hold)**. Once the rental is confirmed, open the event in Google Calendar and delete "(hold)" from the title. Step 5 reminds you.
- A **private** event goes on the calendar for the whole time the hall is booked, setup and cleanup included, since no one else comes to it.
- A **public** event goes on the calendar at the event's own times, so people coming know when it starts. Its description starts with what the renter wrote for the calendar, and the ticket price and where to buy tickets. The website's Calendar page shows the description, with the ticket address as a link. Tidy what they wrote in **Details** before you click **Add to Google Calendar**, or edit it in Google Calendar afterwards. When setup or cleanup runs beyond the event, the description has a line like **Hall in use: 5:30 pm – 10:30 pm**. The website shows it under the event ("Hall in use 5:30 pm – 10:30 pm, for setup and cleanup") and uses it to spot clashes, so leave it in.`,
  },
  {
    key: 'rentals-paperwork',
    title: 'Rentals: paperwork and payments',
    audience: ['scheduler', 'treasurer'],
    markdown: `Step 4, **Collect the agreement, rent and deposit**. A rental is confirmed once three things arrive: the signed rental agreement, the rent and the deposit check.

- **The rent** can be paid online or by check. The **Date available** email gives the renter the link to the hall's **Zeffy** page and the exact amount to enter. The link isn't on the public website, so nobody pays before they've been told the date is free. After paying, Zeffy sends the renter to the website's **Thank you for your rental payment** page, which reminds them to send the agreement and the deposit.
- **The deposit** is always a separate check, even when the rent is paid online. It's held until the hall has been checked.
- **The agreement** can come back as a photo or PDF, in a reply to info@, or on paper with the checks. Look in both places before you send a reminder.
- Checks, and a paper agreement, go in the mailbox at 17 Main Street, or to the hall's mailing address (from Site settings). Checks are payable to **Friends of the Montague Common Hall**.

While you wait, the step says **Waiting for the renter** and how many have arrived, such as "1 of 3 in".

As each one arrives, open step 4 and fill in:

- **Signed agreement received**: the date it came.
- **Rent received**: the date, the check number (or "Zeffy" if it was paid online) and the amount.
- **Deposit check received**: the date and the check number.

Click **Save**. When all three are in, the rental is confirmed by itself.

### Rent paid online

The website doesn't know when someone pays on Zeffy. Someone who can sign in to the hall's Zeffy account has to look there, then record the payment here. **Renters type the amount themselves, so fill in exactly what came in.**

If the renter cancels at least a week before the event, the rental agreement says they get the rent back. If they paid online, refund them in Zeffy.

### If the amount isn't the rent

However the rent is paid, the website compares the **Amount** you fill in with the rent on the rental. If they differ, step 4 says **Check the rent amount** and shows by how much, and the rental is listed under **Check the rent** on the dashboard until it's closed. First check that you typed what came in. Then:

- **Too little**: ask the renter for the rest. When it comes, change the amount to the total.
- **Too much**: refund the extra (in Zeffy, if they paid online), then change the amount to what the Hall kept.
- **A different rent was agreed**: set it by hand under **Details → Date, times and rent**.

The flag goes when the two match. It's a reminder only: the rental is still confirmed once all three things are in. The website can't read the signed agreement, so check for yourself that any rent written on it is the one on the rental.

If the renter is serving alcohol, they also need a one-day insurance rider. Step 4 reminds you, and has an **Alcohol insurance rider received** box to tick when their copy arrives. The rental is confirmed without it, so check it before the event.

If something is slow to arrive, the **Paperwork reminder** in the step lists only what's still missing (including the insurance rider, if they're serving alcohol), with the payment link if the rent hasn't come, a link to the agreement (which they can send back by replying with a photo or PDF), and where to bring or mail checks.

The treasurer can fill these in too.`,
  },
  {
    key: 'rentals-before',
    title: 'Rentals: before the event (lock box or key)',
    audience: ['scheduler'],
    markdown: `Step 5, **Lock box combination or key**. Until a week before the event, the step says **Not yet** and gives the date to send the email from.

First choose **How will they get in?**:

- **Lock box combination, by email** (the usual way): the hall key is in a combination lock box.
- **A board member hands them the key**: someone meets the renter with the key.

Then:

1. Click **Draft in Gmail** next to **Before your event**. The email has the heating instructions in winter (or the cooling instructions in summer), the link to the PA system video if they asked to use the PA system, and the renter's private link to the online checklist, to fill in before they leave. With the lock box, it gives the combination. With a key, it asks the renter to reply to arrange the handover, and says: "Return the key to the dropbox on the inside of the fence at 17 Main Street, Montague."
2. Check the From line shows info@, and send it.
3. Click **Yes, it's sent**. This fills in **Before your event email sent** with today's date. Click **Save** on the rental, and the step's **Handled by** fills in with your name if no one was chosen.

If you haven't yet, also open the event in Google Calendar and delete "(hold)" from its title, now the rental is confirmed. The step reminds you.

The combination comes from **Site settings → Rentals**. If it's missing there, the button is greyed out. Only schedulers and admins can see the combination; it never appears on the public website. Change it there whenever the box is reset.

On the dashboard, **Coming up** shows a tick when each rental is on the calendar and its combination has been sent.`,
  },
  {
    key: 'hall-checkers',
    title: 'Hall checkers: start here',
    audience: ['checker'],
    markdown: `A hall checker looks over the hall the morning after each event in their month, and records how it was left. The renter's deposit is settled only after that.

### Before your month

- See which months are yours under **Board → Hall checker duty**.
- Look at the website's **Calendar** page for what's on that month, and at **Coming up** on the dashboard for the rentals.
- Make sure you can get in. If you don't have a key, ask a scheduler for the lock box combination: only schedulers and admins can see it.
- If you can't do a month, or one of its events, tell a scheduler early. They can change the month's checkers, or choose someone else in step 7 (**Handled by**) of that rental.

### The morning after an event

1. At about 8 am (9 am in summer), the website emails you a link to the rental. If someone else is on duty too, the email says so: agree which of you will go.
2. Look over the hall that day, before anyone else uses it if you can.
3. Open the link in the email and sign in. Open step 7, **Check the hall and settle the deposit**, and record what you found. The next section, "Rentals: checking the hall after an event", shows how.

The email covers only events that have a confirmed rental on the website. Events added straight to the Google Calendar don't send one.

### What to look at

Renters are asked to leave the hall in this state:

- **Trash**: all taken away, including from the kitchen and bathrooms.
- **Floors**: the main hall dry mopped; the entryway and cloakroom swept and vacuumed; the dining hall and kitchen swept if they were used.
- **Furniture**: back where it belongs, with the piano lids closed. Decorations, tape and signs gone.
- **Kitchen**: oven and burners off, coffeemakers unplugged, dishes and carafes washed, and counters, tables and sinks wiped.
- **Bathrooms**: clean, with the toilets flushed and not running. The hot water heater, in the bathroom next to the kitchen, is off.
- **Heat**: in cooler months, the thermostat set as the instructions beside it say.
- **Downstairs**: the doors left open, and the dehumidifier working.
- **Lights, windows and doors**: lights off, windows closed, and the front door locked at the top and bottom.
- **The key**: back in the lock box, if that's how they got in.

Look too for anything broken, missing or left behind.

The full list renters get is under **Content → Rental rates & FAQ → Checklist**. If the renter has sent theirs in, their answers are in step 6 of the rental.

### If something is wrong

- Take photos, and write what you found in step 7.
- **Tell a scheduler yourself.** The website doesn't email anyone when you record a check.
- For anything urgent, such as a leak, no heat in winter or a door that won't lock, call another board member straight away.`,
  },
  {
    key: 'rentals-check',
    title: 'Rentals: checking the hall after an event',
    audience: ['checker', 'scheduler'],
    markdown: `Step 7, **Check the hall and settle the deposit**. The morning after each event, a hall checker looks over the hall and records how it was left. Then the treasurer or a scheduler settles the deposit in the same step (see "Rentals: the checklist, the key and the deposit").

### Who checks

Under **Board → Hall checker duty**, choose who checks the hall in each month of the year. Any board member can be chosen, and a month can have more than one: click the month's box and pick as many as you like. Schedulers and admins can change the list. Being on it is what makes someone the hall checker: there's no Hall checker tick box on board members.

Each rental's step 7 goes to whoever is on duty for the event's month, shown as **On duty:** and their names. Only they, and schedulers, can record the check. To have someone else do it for one rental, choose them in the step's **Handled by**: then only they (and schedulers) can.

### The day-after email

Each morning the website emails the checkers for any event held the day before, with a link to the rental. With more than one on duty, each gets the email, which names the others, and only one of you needs to check. Anyone who'd rather not get these can untick **When I'm on hall checker duty, email me the morning after each event** on their account. If no one is on duty that month, the schedulers get the email instead, so someone can arrange it.

### Recording the check

Open the rental (from the email, or from **After the event** on the dashboard). Once the event is over, step 7 is open, even if the key or the checklist hasn't come back yet:

1. Under **How was the hall left?**, choose **Good**, **Fair** or **Bad**.
2. Under **What did you find?**, note anything broken, left behind or not cleaned.
3. Click **Save**.

The step then shows how the hall was left, with who recorded it and when.`,
  },
  {
    key: 'rentals-after',
    title: 'Rentals: the checklist, the key and the deposit',
    audience: ['scheduler', 'treasurer'],
    markdown: `Step 6, **Checklist and key**. Until the event, it says **Not yet**.

**The checklist.** Renters fill in the checklist online, from the private link in the Before your event and Thank you emails. They mark each item **Done** or **Doesn't apply**, and say if anything is broken or needs attention. When they send it, **Checklist returned** is ticked by itself, the schedulers get an email, and step 6 shows their answers (items marked "Doesn't apply" stand out). Every checklist is also listed under **Inbox → Renter checklists**. If a renter returns a paper checklist instead, tick **Checklist returned** yourself.

**The key.** Tick **Key returned** when it's back in the lock box, or in the dropbox at 17 Main Street if they had a key.

The **Thank you** email in step 6 thanks the renter and asks only for whatever hasn't come back yet, with the checklist link.

### The deposit

The deposit is settled at the bottom of step 7, **Check the hall and settle the deposit**, once the hall checker has recorded how the hall was left. The treasurer can do it too. Under **Deposit**, choose what happened to the deposit check: **Check destroyed**, **Check mailed back**, **Part kept** or **Kept in full**. If any was kept, give the **Amount kept** and **Why it was kept**.

**The deposit check goes back (destroyed or mailed) only once the hall has been checked and the checklist is in.** Until then, the step says what's still needed, and the website won't save **Check destroyed** or **Check mailed back**. Keeping some or all of it needs the hall check.

Click **Save**. When the key, the checklist, the hall check and the deposit are all done, the rental closes by itself, and the page says **All done**.`,
  },
  {
    key: 'rentals-rent',
    title: 'Rentals: how the rent is worked out, and changing the rates',
    audience: ['scheduler', 'treasurer', 'admin'],
    markdown: `The rent is worked out from **Content → Rental rates & FAQ**:

- **By the hour**: the hours from arrival to leaving (setup and cleanup are included) at the hourly rate, with a 2-hour minimum. A booking longer than the hourly limit (6 hours unless the rates say otherwise) is charged the full-day rate.
- **Full day**: the full-day rate.
- Extras, such as the PA system, are added from **Other charges**.

The rates are the same all year. The booking at the top of each rental shows the rent, the deposit and how the rent was worked out.

**When the rates change, rentals already on the website keep the rent they had.** If you then change a rental's date, times, spaces or PA system, its rent is worked out again at the new rates. To keep the old price, set the rent by hand.

To charge something different (for a recurring or low-impact discount, a sustaining member's free hours, or a cloakroom-only rental), open **Details → Date, times and rent** on the rental, tick **Set the rent by hand**, enter the **Agreed rent** and say **Why**, then save. The **Deposit** starts at the amount in the rates; change it there if needed.

### Changing the rates (admins)

Open **Content → Rental rates & FAQ**:

- **Rates** tab: the hourly rate, how many hours it applies up to, and the full-day rate. Also the **Other charges** and **Rate notes**. The Rent the Hall page and the Request a date form change as soon as you save. The rental agreement is a PDF that gives the rates too, so replace it at the same time (see Documents below).
- **FAQ** tab: the questions and answers on the Rent the Hall page.
- **Documents** tab: the rental agreement, the renter checklist, and the heating and cooling instructions. The replies to renters find these by their labels, so keep the words "agreement", "checklist", "heating" and "cooling" in the labels. To replace one, upload the new PDF under Photos & files first, then choose it here.
- **PA system video** tab: the link to the video that shows renters how to use the PA system, and a few words about it. Until there's a link, the page says the video is coming soon. Renters who asked to use the PA system also get the link in the Before your event email.

The Rent the Hall page's title, introduction and photo are under **Pages → Rent the Hall**.`,
  },
  {
    key: 'rental-emails',
    title: 'Rentals: changing the emails to renters',
    audience: ['scheduler', 'editor'],
    markdown: `The emails to renters are written under **Content → Rental emails**: **Request received**, which the website sends by itself as soon as someone sends the Request a date form, and the emails schedulers send from a rental's steps (**Date available**, **Date taken**, **Paperwork reminder**, **Before your event** and **Thank you**). Editors and schedulers can change them. There's a tab for each email, with its **Subject** and the **Email** itself, in the same kind of edit box as the website's pages.

Words in curly brackets, like **{greeting}** or **{when}**, are filled in for each rental (when a scheduler clicks **Draft in Gmail** or **Copy**, or when Request received is sent). Each tab lists the ones it can use and what they become. Type them exactly as listed, braces included. Some, such as **{alcohol policy}** or **{payment link}**, are empty for some rentals: then the whole line they're on is left out, so give them a line of their own.

- **Request received** goes out by itself, so check it carefully after changing it. Its fill-ins repeat only what the renter chose on the form (the date, times and so on), never their own words.
- **Bold**, italics and headings don't carry over: the emails are plain text. A link shows as its words followed by the address.
- To go back to the standard wording of an email, empty its Email box and save. An empty Subject uses the standard subject, shown greyed out in the box.
- The scheduler can still change anything in Gmail before sending.
- **Save** keeps the change for every rental from then on.`,
  },
  {
    key: 'calendar',
    title: 'The hall calendar',
    audience: ['everyone'],
    markdown: `The hall's events live in the Google Calendar of the **admin@** account. The website's Calendar page, the "Coming up at the hall" list on the home page, the rental form's date check and the clash warnings all read from it.

- **To add a public event** (a concert, a dance, a class), add it in that Google Calendar. The website shows it within about 5 minutes. Put the event's own times in the event. If the hall is in use for longer, for setup or cleanup, add a line to the description like **Hall in use: 5:30 pm – 10:30 pm**.
- **Rentals** are added from each rental record with the **Add to Google Calendar** button; see "Rentals: holding the date".
- The calendar is **public**. Use "Private event" for private bookings, and never put renters' names or contact details in it.
- Visitors can subscribe to the calendar from the Calendar page.
- The calendar the website uses is set under **Site settings → Calendar** (admins only).`,
  },
  {
    key: 'pages',
    title: 'Editing website pages',
    audience: ['editor'],
    markdown: `Every page except the home page is under **Content → Pages**. Each page has:

- **Title**.
- **Introduction**: shown in larger type under the title, and used by search engines.
- **Photo** and **Photo size**: beside the text, or wide above it (wide suits landscape photos).
- **Page text**.

On **Rent the Hall**, **Request a date**, **Calendar**, **Donate** and **Contact**, your text appears at the top, and the rates, calendar, donation buttons or form are added below it automatically.

The site's main pages (About, Rent the Hall, Request a date, Calendar, Donate, Get Involved, Directions, Contact and Privacy) can be edited but not deleted, and their web addresses can't change. Neither can **Thank you for your rental payment**, the page Zeffy sends renters to after they pay. It isn't in the menu, and search engines are asked to leave it out. The menu at the top of the website is fixed; ask the maintainers to add a page to it.

There is no News page any more. **Content → Old news posts** keeps the old newsletters and posts, which still open at their own addresses. Announcements go out in the newsletter, or in the announcement bar (**Site settings → Announcement bar**).

The **Privacy** page, linked at the bottom of every page, says what the website collects and who sees it. If the hall starts using people's details in a new way, or a new service, change that page too.

### Drafts and publishing

- **Save draft** keeps your changes without showing them to visitors.
- **Publish changes** puts them on the website.
- The **Versions** tab keeps the last 25 versions of each page, newest first, with **who saved each one**. Click a date to compare that version or restore it.
- **Last changed by**, at the right of every page, shows who saved it most recently.

### Writing page text

- To link to another page of the site, select the words, click the link button, and choose **Internal link**, then the page. Or choose **Custom URL** and type the page's address, such as /contact.
- Use **headings** to break up long pages. Each heading can be linked to directly: a heading "Parking" on the Directions page can be linked as /directions#parking.
- A link to **Google Maps** shows a small map of the hall.
- A **PDF** added to the text is shown on the page, with a link to open it.`,
  },
  {
    key: 'home-page',
    title: 'The home page',
    audience: ['editor'],
    markdown: `Open **Content → Home page**.

- **Welcome** tab: the big heading and text at the top, the photo, and the "What the hall offers" list. The photo is also the one shown when someone pastes a link to the website into an email or a post.
- **Fundraising campaign** tab:
    - whether to show the campaign
    - its heading, text and photo
    - the goal
    - **Raised so far**
    - what the money pays for
    - the donor recognition text

**Raised so far** doesn't update by itself. Copy the total from the Givebutter dashboard now and then.

The "Coming up at the Hall" list comes from the hall calendar.`,
  },
  {
    key: 'media',
    title: 'Photos and files',
    audience: ['editor'],
    markdown: `**Content → Photos & files** holds every photo and PDF used on the site.

- Upload images or PDFs. Each needs a **Description**: say what the photo shows for visitors who use screen readers (e.g. "The hall seen from the common in spring"). For a PDF, use the document's title.
- The site can't crop photos, so crop them before uploading. Large photos are fine, up to 20 MB: visitors are sent a smaller copy that suits their screen, and your original is kept as it is.
- To use a photo, choose it in a page or the home page. You can also upload one from there directly.

### Folders

Photos and files are sorted into folders: **Images** (with **The hall**, **Events**, **Repairs and improvements**, and **Maps and graphics** inside it) and **Files** (with **Rental documents** and **Posters and notices**).

- **Photos & files** opens showing the folders. Click a folder to go into it, and use the path at the top of the page to go back. To see everything in one long list instead, with each one's folder, click **All Photos & files** at the top right; **By Folder** goes back. The admin remembers which you used last.
- **To make a folder**, open the folder it belongs in and click **Create New → Folder** (at the top level, **Create folder**).
- **To move a photo or file**, open it and click the folder button above the picture (it shows the folder it's in now). Choose the new folder, then click **Save**.
- Photos uploaded from a page start outside the folders. Move them into one when you have a moment.
- Folders are only for finding things in the admin. Moving a photo or file doesn't change its web address or where it appears on the site.`,
  },
  {
    key: 'messages',
    title: 'Messages from the Contact page',
    audience: ['editor'],
    markdown: `Notes sent from the **Contact** page are kept under **Inbox → Messages**. Each one is also emailed to the address in **Site settings → Contact details → Send website form submissions to** (info@). The sender gets an email copy of what they sent.

- To answer, reply to the alert email. The reply goes to the person who wrote, not to the website.
- Then set the message's **Status** to **Answered** and click **Save**.
- If they ticked the box to join the mailing list, they're added to **Mailing list signups** automatically.`,
  },
  {
    key: 'newsletter',
    title: 'The mailing list and Givebutter',
    audience: ['editor'],
    markdown: `**Inbox → Mailing list signups** lists everyone who asked for news by email, from the signup box at the bottom of every page or the tick box on the Contact form.

- Each new signup is added to **Givebutter's contacts** automatically. It gets the tag **Website signup** and is marked as subscribed to email. Its **Added to Givebutter** box is then ticked.
- If the person is already in Givebutter, their existing contact just gets the tag, with no duplicate.
- A signup left **unticked** couldn't be added (Givebutter was busy, for example). Add them in Givebutter by hand, then tick the box and click **Save**.
- The 696 contacts from the old website were imported in December 2026, and show **Imported** as their source.

Newsletters are written and sent in Givebutter, to all contacts or to a tag such as Website signup. Givebutter handles unsubscribes. To remove someone completely, remove them in Givebutter, and ask an admin to delete them here.`,
  },
  {
    key: 'donations',
    title: 'Donations and the fundraising campaign',
    audience: ['editor', 'admin'],
    markdown: `Donations go through **Givebutter**. Nothing about donors is stored on the website.

- The **Donate** page's two options (a sustaining membership and a one-time gift) and the note about Givebutter's optional tip are set in **Site settings → Donations** (admins). Each has a heading, text, small print, a button label and its Givebutter campaign link. The optional widget ID makes the button open Givebutter's checkout in a pop-up.
- The home page's campaign progress is updated by hand: **Content → Home page → Fundraising campaign → Raised so far** (editors).`,
  },
  {
    key: 'site-settings',
    title: 'Site settings',
    audience: ['admin'],
    markdown: `**Admin → Site settings** has these tabs:

- **Contact details**:
    - the hall's street address and mailing address (the mailing address is used in the replies to renters)
    - the public email address
    - **Send website form submissions to**, where contact messages go
    - the Facebook link and the map link
- **Calendar**: the Google Calendar ID the website reads from.
- **Donations**: the Donate page's options; see "Donations".
- **Announcement bar**: a short notice at the top of every page, with an optional link. Tick **Show announcement** to turn it on, and untick it to take it down.
- **Rentals**: the lock box combination, the most people allowed in the hall (the Request a date form won't take a larger attendance), and the alcohol policy sent to renters who serve alcohol. It also has the **Link for paying rent online**, the hall's Zeffy page, which goes in the emails to renters. If it's empty, the emails ask for a check. Schedulers can change this tab too, except the payment link: only admins can, because it decides where renters' money goes.`,
  },
  {
    key: 'board-members',
    title: 'Adding board members and setting roles',
    audience: ['admin'],
    markdown: `Board members are under **Admin → Board members**.

- **To add someone**: click **Create New**, enter their name and email, tick their roles, and click **Add and email them a link**. They get an email with a link to choose their own password, which works for 7 days. You never need to know it.
- **If the email didn't arrive, or the link has run out**: ask them to check their spam folder and that their email address is right. Then open the member and click **Email them a link to choose a password**. Only the newest link works.
- **To change roles**: open the member, tick or untick the boxes, and click **Save**. Members can change their own name, email and password, but not their own roles.
- **Hall checkers** aren't ticked here. Choose them under **Board → Hall checker duty**. The **Roles** column of the list shows **Hall checker** beside whoever is on duty this month, and it changes by itself when the month does.
- **To reset a forgotten password**: the member can click **Forgot password?** on the sign-in page to get an email with a link. Or open the member and click **Email them a link to choose a password**.
- **Change Password** on someone else's page is a last resort, for when email isn't reaching them. If your browser offers to save that password, say no: otherwise it may sign you in as them next time.
- **To remove someone**: open them and delete them.
- At least one member must stay an admin. The site won't let you remove or untick the last one.

Schedulers get an email for every rental request, so keep the scheduler ticks up to date.

### The Schedulers group in Google Workspace

Schedulers are also members of the **Schedulers** group in Google Workspace, which the website can't change. So when you tick or untick **Scheduler**, or delete a scheduler, the website adds a reminder to the **To-do list**: "Add (name) to the Schedulers group in Google Workspace", or "Remove (name) from…". Whoever looks after Google Workspace changes the group in the Google Admin console (admin.google.com, signed in as admin@montaguecommonhall.org), under **Directory → Groups**, then ticks the to-do off.

Every member also has **When I'm on hall checker duty, email me the morning after each event**, ticked to start with; they can untick it on their own account.`,
  },
  {
    key: 'email-accounts',
    title: 'Email and Google accounts',
    audience: ['everyone'],
    markdown: `The hall's email and calendar are in **Google Workspace**:

- **info@montaguecommonhall.org** is the hall's main mailbox. Replies to renters and to messages are sent from here.
- **admin@montaguecommonhall.org** owns the hall's Google Calendar and runs Google Workspace. Keep its password safe.
- Emails from the website (new rental requests, contact messages, copies to visitors) come from **website@mail.montaguecommonhall.org**. Replying to one goes to the person who wrote.

### Using more than one Google account

If your browser is also signed in to a personal Google account, it's easy to send from the wrong one. The **Draft in Gmail** and **Add to Google Calendar** buttons ask Google for the right account first, but always check before you send or save:

- in Gmail, the **From** line should show info@
- in Google Calendar, the account at the top right should be admin@

A separate browser profile for the hall's accounts makes this easier.`,
  },
  {
    key: 'help',
    title: 'Getting help and keeping this guide up to date',
    audience: ['everyone'],
    markdown: `If something on the website doesn't work, tell the website maintainer. Say what you were doing, which page you were on, and what you saw. The **Website maintainer** tab, at the top of this page, has a list of who holds that job and the hall's accounts, and explains how to take it over.

### Editing this guide

Editors and admins can change this guide on the **Change the guide** tab:

- Each section has a **title**, **who it's for**, and its text.
- Drag sections to reorder them, or click **Add section** at the bottom.
- Click **Save** when you're done.
- Earlier versions are kept, with who saved each one; open **Versions** at the top of the page to see or restore one.

When the website gets new features, the maintainers update the matching sections here. Each section's **Key** lets them find it, so leave the keys as they are. If you've rewritten a section, tell the maintainers, so an update doesn't overwrite your wording.`,
  },
  ...MAINTAINER_SECTIONS,
]
