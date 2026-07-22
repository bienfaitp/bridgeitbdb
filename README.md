# BridgeIT BdB — Deploy Kit (app + reminder backend)

One Netlify site that serves the BdB app **and** sends real email reminders
when bills are due. No separate server to run.

## What's in here

```
public/index.html                 → the BdB app
netlify/functions/subscribe.mjs   → API the app calls to save your email + bills
netlify/functions/reminders.mjs   → daily job that emails due-bill reminders
netlify.toml                      → tells Netlify where things live
package.json                      → one dependency (@netlify/blobs)
```

## How it works

1. In the app: Settings → Email reminders → enter your email → **Turn on & sync my bills**.
2. The app POSTs your email + bill list to `/api/subscribe`, stored in Netlify Blobs.
3. Every day at 13:00 UTC, `reminders.mjs` wakes up, checks every subscriber's
   bills, and emails anyone with a bill **due today** or **due in 2 days** (via Resend).
4. Edit a bill in the app and it re-syncs automatically a couple seconds later.

## Deploy steps (about 15 minutes)

### 1. Get a Resend account (email sender)
- Sign up at resend.com (free tier: 3,000 emails/month — plenty to start).
- Create an **API key**.
- **Important:** the default `onboarding@resend.dev` sender can only deliver to
  *your own* Resend account email — fine for testing yourself, not for real users.
  For real users, verify a domain you own in Resend (e.g. `bridgeit.app`) and
  set `FROM_EMAIL` to something like `BridgeIT BdB <reminders@bridgeit.app>`.

### 2. Deploy to Netlify
Functions need a build step (npm install), so drag-and-drop of the raw folder
won't work. Either:

**Option A — GitHub (recommended):** push this folder to a repo, then in
Netlify: *Add new site → Import from Git*. Netlify reads `netlify.toml` and
does the rest.

**Option B — Netlify CLI:**
```
npm i -g netlify-cli
cd this-folder
npm install
netlify deploy --prod
```

### 3. Set environment variables
In Netlify → Site settings → Environment variables:

| Key            | Value                                        |
|----------------|----------------------------------------------|
| RESEND_API_KEY | your Resend API key                          |
| FROM_EMAIL     | `BridgeIT BdB <reminders@yourdomain.com>`    |

Redeploy after setting them.

### 4. Test it
- Open your site, go to Settings → Email reminders, enter your email, turn on.
  You should see "N bills synced."
- To test the email without waiting for 13:00 UTC: Netlify dashboard →
  Functions → `reminders` → you can trigger scheduled functions manually
  from *Logs* → "Test run", or temporarily change the schedule.
- Set a bill's due day to today's date or 2 days out so the job has something
  to send.

## Privacy note (worth showing your users)

Turning on reminders stores the user's **email address, bill names, amounts,
and due days** on your Netlify site's storage. Nothing else leaves the device.
Say that plainly in your privacy page — trust is the product.

## Phase 2 — SMS (when you're ready)

Email is free; SMS costs money per message. When you want texts:
- Sign up for Twilio, buy a number (~$1/mo, ~$0.008/SMS in the US).
- In `reminders.mjs`, alongside the Resend call, POST to
  `https://api.twilio.com/2010-04-01/Accounts/{SID}/Messages.json` with
  Basic auth (`TWILIO_SID` / `TWILIO_AUTH` env vars) and `To`/`From`/`Body`.
- Add a phone field next to the email field in the app's Settings and pass it
  through `subscribe.mjs` (validate it — digits, 10–15 chars).
- US note: application-to-person SMS requires A2P 10DLC registration through
  Twilio for reliable delivery. It's a form, not a wall, but budget a few days.

## Costs at small scale

- Netlify free tier: covers the site, functions, and scheduled job.
- Netlify Blobs: free tier covers thousands of subscribers.
- Resend free tier: 3,000 emails/month ≈ ~100 users getting daily-ish emails.
- Total to launch: **$0** (plus a domain if you verify one for sending).
