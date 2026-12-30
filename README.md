# Solar & Storage Pakistan — Expo Control Room

One website for the whole 2027 expo team (9–11 April 2027, Lahore Expo Centre).

| Screen | What it does |
|---|---|
| **Dashboard** | Countdown, booths booked per hall, SQM sold, contract value / received / outstanding, sponsors, onboarding progress, upcoming posts, recent activity |
| **Floor Plans** | Hall 1, 2, 3, 4 plans. Add a brand with booth numbers → it is drawn on its booths automatically (name + logo, coloured by sponsor tier). Click free booths to select and assign. Download one hall or all halls + exhibitor list as **PDF** |
| **Exhibitors & Booths** | The full sheet: logo, brand, hall, booth no., booth count, SQM, sponsor, status, contact, amount, received, balance. Search, filter, sort, add / edit / delete, export **Excel / CSV**. Booths that are not on any plan yet are allowed (“off plan”). Double bookings are flagged |
| **Sponsors** | Title, Platinum, Diamond, Gold sponsors with their package |
| **Onboarding & Reveals** | Per brand: WhatsApp group → Exhibitor/logo post → Final reveal post → Brand video (“we’re joining”), with date, link and note |
| **Branding & Videos** | Expo branding design checklist (artwork received → design → approved → printed → installed) and brand video checklist (raw → edited → approved → posted), with Drive and posted links |
| **Social Calendar** | Month / list view. Each post: 1 date, 2 Drive link, 3 caption (copy button), 4 posted links after posting. Posting a reveal/video post ticks the brand’s onboarding step automatically |
| **Documents** | Invoice, Booking Form, Confirmation Letter, Contract in the Solar & Storage designs. Pick a brand → everything fills in (editable) → Download PDF. Invoice numbers count up automatically. Every document made is saved on that exhibitor, and you can upload files too (signed contracts, payment slips, receipts) — all downloadable again from the exhibitor’s card or the Documents page |
| **Team & Roles** | Admin · Expo/Floor plan · Forms & Accounts · Design & Video · Social Media — each person only sees their screens |
| **Settings** | Event details, signatory (Areesha Shahzad, Head of Marketing), bank details, terms, sponsorship packages, logo / signature / stamp, backup & restore |

---

## Run it right now (demo mode)
Open `index.html` through any web server (or just deploy it, step 2). With no database connected it runs in **demo mode**: data is saved only in that browser. Demo logins are on the sign-in screen (Areesha Shahzad = admin).

## Put it online for the team (free, ~15 minutes)

### Step 1 — Database + logins: Supabase (free)
1. Go to **supabase.com** → sign up → **New project** (region: Singapore or Mumbai is closest to Pakistan). Save the database password somewhere.
2. Left menu **SQL Editor** → **New query** → paste everything from `supabase/schema.sql` → **Run**.
   Then do the same with `supabase/history.sql` (records the full history).
3. Left menu **Authentication → Sign In / Providers → Email**: for an internal team tool, turn **“Confirm email” off** (so people can log in immediately).
4. **Project Settings → API**: copy the **Project URL** and the **anon public** key into `js/config.js`:
   ```js
   SUPABASE_URL: "https://xxxx.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi..."
   ```
   (The anon key is meant to be public; security comes from the rules in `schema.sql`.)

### Step 2 — Website hosting (pick one)
- **Netlify Drop (easiest):** go to **app.netlify.com/drop** and drag the whole folder in. You get a link like `ssp-expo.netlify.app`. To update later, drag the folder again.
- **GitHub + Netlify/Vercel (best long-term):** create a GitHub repository, upload these files, then in Netlify/Vercel choose “Import from GitHub”. Every change you push goes live automatically.
- **GitHub Pages:** repository → Settings → Pages → Deploy from branch `main` / root.

### Private details (not in this public code)
Bank account no., IBAN, SWIFT, the signature and the company stamp are **not** stored in this repository. After the first login, the admin enters them in **Settings** (bank fields + upload signature & stamp). They are then saved only in your private Supabase database and appear on every invoice, booking form and contract.

### Step 3 — First login
1. Open your site → **Create an account**. The **first** account becomes **Admin** (use Areesha’s email).
2. The admin signs in once — the exhibitors from the three hall plans load automatically.
3. Everyone else opens the link → **Create an account** → they show as “Waiting for approval” → admin sets their role in **Team & Roles**.

### Where is the data saved?
In your Supabase database (PostgreSQL, hosted). Logos, signature and stamp are stored inside the records (resized small). Generated PDFs and uploaded files go to a private Supabase Storage bucket called `files` (created by `schema.sql`, 1 GB free). Use **Settings → Download backup** regularly; the same file restores everything (and moves demo data to the live site).

## Files
```
index.html            the app
js/config.js          ← paste Supabase URL + key here
js/app.js             screens
js/map.js             hall plan drawing + map PDF
js/maps-data.js       booth positions on the four hall plans
js/docs.js            invoice / booking form / confirmation / contract designs
js/store.js           database (demo = browser, live = Supabase)
js/seed.js            starting exhibitor list taken from the hall plans
assets/               hall plans, logo, signature, stamp
supabase/schema.sql   database setup
vendor/, fonts/       libraries & fonts (no internet CDN needed)
```

### Changing a hall layout later
Booth rectangles live in `js/maps-data.js` (`[x, y, width, height, [[booth rows]], kind]` in pixels on the 1600×1284 plan image). If the venue plan changes, replace `assets/hallN.jpg` and adjust the numbers. Booths not on a plan can always be added in the list as “off plan”.
