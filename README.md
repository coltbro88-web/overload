# Overload

Progressive overload tracker for a five-day split, plus a cut log: calories in and out,
cumulative deficit, and four daily checks (IM8, creatine, protein, calorie cap).

Vite + vanilla JS, installable as a home-screen app, data in Supabase, hosted on Vercel.

## How data is saved

Every change is written to the phone first and queued, then sent to Supabase when there
is a connection. Logging keeps working with no signal; the label under the app name shows
whether everything has synced.

## Setup

1. Supabase: create a project, then run `supabase/schema.sql` in the SQL Editor.
2. Vercel: import this repo and add two environment variables from Supabase
   (Project Settings > API):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (the publishable / anon key, never the service key)
3. Deploy, open the URL in Safari on your iPhone, then Share > Add to Home Screen.

There is no sign-in. Anyone with the URL can read and change the log.

## Local development

```
npm install
cp .env.example .env   # fill in the two values, or leave empty to run on this device only
npm run dev
```

## Changing the plan

The split, rep ranges and weight jumps are the `PLAN` list at the top of `src/main.js`.
The cut goal, deficit range, protein goal and calorie cap are the constants named
`GOAL_LB`, `LO`, `HI`, `PROTEIN_GOAL` and `CAL_CAP` in the same file.
