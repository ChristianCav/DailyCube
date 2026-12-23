# DailyCube

DailyCube is a website for speedcubers to time their solves, save their results, and track their progress with statistics.

Speedcubers can also turn a session into a shareable recap that highlights their results and post it for others to see.

## Run locally

Run `npm ci` and `npm run dev` with Node 22.17 or newer. Open http://localhost:5173. Guest sessions, including solves recorded before accounts were added, stay in the current browser. Sign out to return to them.

## Enable accounts

1. In your Supabase project, enable the Data API and email/password authentication. Run [001_sessions.sql](supabase/migrations/001_sessions.sql) once in the SQL Editor. The migration grants access to authenticated users and limits each user to their own data.
2. Copy [.env.example](.env.example) to `.env.local` in the project root. Fill in the project URL and publishable key. Both values are visible to browsers. Keep secret keys out of these fields.
3. Set the Supabase Auth Site URL to `http://localhost:5173` for local email confirmation. Restart `npm run dev` after changing the environment. Express serves the API and the web app together.
4. Use **Sign in → Create an account** and confirm your email if prompted. Create a session with **+**, time a solve, and reload. Sign in from another browser and choose the same session to check its history. Reopen the session or refresh to fetch changes from another device.

For a local production preview, run `npm run build` followed by `npm run preview`. Rebuild after changing the Supabase settings.
