# DailyCube project plan

DailyCube is a web app for speedcubers to time solves, track their progress, and turn a practice session into a recap they can publish to a feed or share by link.

## MVP

- **Timer.** Start with 3x3 and support keyboard and touch controls. Show a scramble for each solve and let users apply a +2 penalty or mark a solve as DNF.
- **Solve history.** Let users create and rename sessions, switch between them, and edit or delete solves. Store the scramble, raw time, penalty, and solve date.
- **Statistics.** Show completed solve count, best single, current and best averages of 5 and 12, and a chart of times over the session. Use WCA-style trimming and DNF handling for rolling averages.
- **Recaps.** Generate a visual summary with solve count, best single, best Ao5 when available, and a progress chart. Let users preview it and add a caption before publishing.
- **Sharing.** Keep practice sessions private by default. Publishing creates a snapshot that appears in a chronological feed and has a shareable link. Let the author unpublish it from both places. Later edits to a session leave its published snapshot intact.

## Technology stack

- **Frontend.** Use React and TypeScript for the timer, solve history, statistics, recap editor, and feed. Generate practice scrambles in the browser with cubing.js.
- **Backend.** Use Express.js on Node.js, written in TypeScript, for the API. Verify Supabase Auth access tokens on authenticated requests and use the caller's identity for database operations so row-level security applies.
- **Database and authentication.** Use Supabase Auth for accounts and Supabase Postgres for profiles, sessions, solves, and recap snapshots. Render recap cards from database records. Add Supabase Storage if the project later includes uploaded photos or videos.

Store elapsed times as integer milliseconds and use the browser's monotonic clock to measure them.

The main records are profiles, sessions, solves, and recap posts. Use database access policies to keep raw sessions and solves private and limit recap publishing and removal to the owner. Expose only the recap data selected for publication.

## Build order

1. **Build the timer.** Generate 3x3 scrambles, record solves with keyboard and touch, and verify that accidental repeat keypresses and taps do not create extra solves.
2. **Save sessions.** Add sign-in and session management. Verify solves persist after a refresh and signed-in users can access their history on another device.
3. **Calculate statistics.** Build the rolling averages and chart. Check short sessions, +2 penalties, and averages with one or more DNFs.
4. **Publish recaps.** Build the preview, share page, and feed. Verify a shared link works while signed out and an unpublished recap disappears from both surfaces.
5. **Prepare for launch.** Check the full flow on desktop and mobile, verify account isolation with two test accounts, and deploy. Include a way to report posts before opening the feed to the public.

## After the MVP

Add more WCA events, csTimer imports, and exportable recap images. Consider following and reactions once the core publishing flow is working.

## MVP completion

A cuber can sign in, finish a practice session, reopen it later, review accurate stats, and publish a recap that another person can open from the feed or a link. The cuber can then unpublish the recap while keeping the session in their history.
