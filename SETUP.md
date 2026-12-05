# Pearl Dreams Safaris: AI assistant + Cloudflare/Firebase verification

> ## New homepage (Pearl Dreams design)
> `index.html` is a brand-new single-page design (own fonts, layout and styling). It links only to its own sections, uses only the numbers +256 762 584 996 and +256 770 462 422, and keeps the booking form (emailed, and saved to Firestore `bookings`), reviews (Firestore `reviews`), the AI assistant and the Cloudflare/Firebase protections.
> - It expects your photos at the site root with the same filenames as your old project (`8ce977a4-...jpeg` hero + gallery images, `video1.mp4`, `video2.mp4`). Keep those files in the repo.
> - The old inner pages (about, services, itineraries, etc.) and the old chat/admin popup are **no longer linked** from the homepage and are removed from `sitemap.xml`. They still contain old Brendava content and styling: delete them, or ask me to rebuild them in the new design. Admin tools are still reachable directly at `/admin.html`.
> - Before the Worker is configured (`bv-config.js` empty) the form falls back to EmailJS directly, as before.

> ## Read first: Pearl Dreams rebrand notes
> **Assumptions to confirm (I could not know these):**
> - **Domain** is assumed to be `www.pearldreamssafari.com` (from your email address). It is set in `CNAME`, `sitemap.xml`, page canonical/meta tags and `worker/wrangler.toml` (`SITE`, `ALLOWED_ORIGINS`). If your domain differs, change it in those places, otherwise the Worker will reject your site's requests.
> - **Admin login** is only `pearldreamssafari@gmail.com`. In Firebase project `pearldreamssafaris-ab35b`: enable Email/Password, **create this user first**, and create the Firestore database.
> - **Cloudflare:** `worker/wrangler.toml` still has Brendava's KV namespace id. Run `npx wrangler kv namespace create LEADS` in *your* account and paste the new id.
> - **EmailJS** now uses your Pearl Dreams service/template/key. Make sure template `template_h6g0ld4` uses `name`, `email`, `phone`, `message` (and `to_email` if your To field uses it).
> - **Cloudinary** is unchanged (`ziudh5iv` / `brendava_gallery`): send me your cloud name + unsigned preset.
>
> **Content still carried over from the old Brendava site (replace before launch):**
> - **Payments:** the 10 safari trips, prices and the "Book & Pay with WeTravel" section are Brendava's. Their checkout links now point to `travel.pearldreamssafari.com` and the DPO card-payment script to a non-working placeholder, so **no payment can reach Brendava**, but trips and payments are not set up for you yet.
> - Testimonials and Stories pages (real Brendava guest reviews and photos), team members/photos, About/Terms/Privacy text, the Location page map, hero/gallery photos, and social-media links (now `#`).
> - I removed Brendava's registration numbers, tax ID, street address, GPS location and social profiles from the site and its search-engine data. Add Pearl Dreams' own, if you have them.

**Nothing changes for visitors until you fill in `bv-config.js` (step 6).** Until then the site runs in
"legacy mode" exactly as before. Do the steps in order.

## What you get

| Feature | How it works |
|---|---|
| **Cloudflare Turnstile** | Invisible bot check. Shows a tick box only if Cloudflare is suspicious. |
| **Firebase verification** | After Turnstile passes, the Worker issues a Firebase sign-in carrying a `human` claim (valid 24 h). Firestore rules and the Worker both require it. Bots without it can't post reviews, chat, send enquiries or use the AI. |
| **AI assistant** | "Ask our AI" button on the public pages. Claude answers via your Worker, so the Anthropic key never reaches the browser. Streamed replies, rate limited, off-topic and prompt-injection resistant. |
| **Email via Worker** | Booking form + chat notifications are emailed by the Worker with EmailJS's *private* key. Bots can no longer burn your EmailJS quota with the public key. |
| **Worker hardening** | Removed the debug `/health` endpoint (it leaked your dashboard key's length and whether a guess matched). CORS limited to your site (was `*`). Constant-time key check. |

## 1. Cloudflare Turnstile
Cloudflare dashboard → **Turnstile → Add widget**. Hostnames: `www.pearldreamssafari.com` and
`pearldreamssafari.com`. Mode: **Managed**. Copy the **Site key** (public) and **Secret key**.

## 2. Firebase
- Project settings → **Service accounts → Generate new private key**. Keep the JSON file private (never commit it).
- Google Cloud console → APIs & Services → Credentials → your Browser key → **restrict to HTTP referrers**
  (`https://www.pearldreamssafari.com/*`, `https://pearldreamssafari.com/*`).
- Authentication → Users: open each admin user and make sure the email is verified. Then you can set
  `REQUIRE_VERIFIED_ADMIN = "true"` in `worker/wrangler.toml` and add the `email_verified` line shown in `firestore.rules`.
- Recommended: turn on **MFA** for the two admin accounts (needs Identity Platform). **Do not enable it yet**:
  the admin login pages don't have a second-factor prompt, so admins would be locked out. Ask me to add that screen first.

## 3. EmailJS
Account → **Security** → enable **"Allow EmailJS API for non-browser applications"**. Account → API keys → copy the **Private key**.
After step 7 works, also restrict allowed domains in EmailJS and consider rotating the public key.

## 4. Anthropic
Create an API key at console.anthropic.com. **Set a monthly spend limit** there. The default model is
`claude-haiku-5-5` (fast and cheap for a chat widget). Change `AI_MODEL` in `wrangler.toml` to use a stronger one.

## 5. Deploy the Worker
From the `worker/` folder (needs Node):
```
npx wrangler secret put TURNSTILE_SECRET
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put EMAILJS_PRIVATE_KEY
npx wrangler secret put FIREBASE_SERVICE_ACCOUNT < path/to/serviceAccountKey.json
```
Your existing `DASH_KEY`, `TG_TOKEN`, `TG_CHAT` secrets stay as they are. Then push to `main`: the existing GitHub Action
deploys the Worker. Check `https://<your-worker>.workers.dev/health` returns `{"ok":true}`.

> **Rotate `DASH_KEY` now.** The old deployed Worker let anyone test guesses against it via `/health`.
> I also restored the `/collect` route (visitor tracking, still consent-gated) which the deployed copy had lost.

## 6. Switch it on
Edit `bv-config.js`: set `apiBase` to your Worker URL and `turnstileSiteKey` to the Site key. Push.

*Testing before real keys:* Cloudflare's dummy keys are site key `1x00000000000000000000AA` and secret
`1x0000000000000000000000000000000AA`. With the dummy secret also set `TURNSTILE_ENFORCE_HOSTNAME = "false"`
in `wrangler.toml` (dummy tokens report hostname `example.com`). Remove that line for production.

## 7. Test on the live site (use a private window)
1. Home page → "Ask our AI" → ask a question. A reply should stream in.
2. Submit the safari enquiry form → email arrives at `pearldreamssafari@gmail.com`.
3. Start a chat (name + email) → send a message → it appears, and you get the notification email. Reply from the admin inbox; it shows for the visitor.
4. Post a review.
5. Browser dev tools → Console should show no red errors.

## 8. Lock down Firestore (last step)
Firebase console → Firestore → **Rules** → paste `firestore.rules` → test in the *Rules Playground* → **Publish**.
(`admin.html`'s Data Center now shows the same rules.) If anything breaks, re-paste your old rules to roll back instantly.
Review two lines I kept as they were: `companyDocuments` and `staff` are **publicly readable**; remove them from the list if they hold anything private.

## 9. Clean up
- Delete the stale `BRENDAVA_SITE/worker/` folder (an older copy of the Worker; only `worker/` is deployed).
- `/global-ai` dashboard still uses `?key=` (still works). `GET /admin/leads` with a Firebase admin token is the safer replacement when you update that page.
- Optional: in Cloudflare → Rules → Transform Rules → *Modify Response Header*, add `Strict-Transport-Security`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`. (GitHub Pages can't set headers itself.)

## Privacy note (please add to `privacy.html`)
> **AI assistant and bot protection.** Our website assistant is powered by Anthropic's Claude. Messages you type into it are
> sent to Anthropic to generate replies, so please don't include passwords, payment or passport details. We use Cloudflare
> Turnstile to tell humans from bots, which may process technical data such as your IP address and browser details.

## Limits worth knowing
- Hourly caps use small KV counters (free KV plan = 1,000 writes/day). Fine for normal traffic; Workers Paid ($5/mo) removes the worry.
- The AI's company facts (trips, prices, contacts) live in `SYSTEM` in `worker/worker.mjs`. Update it when your trips change.
- Each verified visitor appears as a user in Firebase Authentication. That's normal and harmless; you can bulk-delete old ones.
