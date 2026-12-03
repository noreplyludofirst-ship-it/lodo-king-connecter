# Match Arena — paid 2-player match platform

Players create or join 2-player matches here, each with a price pool they choose (default tiers: 10, 50, 100, 150, 5000 in the platform currency). A player can run more than one match at a time. Matches are played in the official game app, then the result is submitted with proof. The platform manages verification, disputes, match history, statistics and administration.

Charging and paying out are **off** (`real_money_enabled = false`). Turning them on needs legal, age-verification and payment-provider compliance first.

The full requirements are in [`prd/prd`](prd/prd). Work is split into 12 milestones; the prompt for each is
in [`prd/milestones/`](prd/milestones).

## Status

**Milestones 1 and 2 are implemented and tested.**

- Milestone 1: foundation, UI and database. See "What Milestone 1 includes" below.
- Milestone 2: registration, sign-in, password reset, session management and player profiles. See "What Milestone 2 includes" below.

Screenshots of each milestone are in `prd/milestones/milestone N/complete ss`.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend and server | Next.js 16 (App Router, Cache Components), React 19, TypeScript |
| Styling | Tailwind CSS 4, design tokens in `app/globals.css` |
| Database | PostgreSQL, accessed with Prisma 6 |
| Login | Custom: bcrypt password hashes and encrypted session cookies (iron-session) |
| Icons | lucide-react |

There is no third-party backend service. All permissions are enforced in server code.

## Running it locally

Requirements: Node.js 22 or newer, and PostgreSQL running locally.

```bash
npm install                      # also generates the Prisma client
createdb ludo_arena              # once: create the database
cp .env.example .env             # then edit DATABASE_URL and SESSION_PASSWORD
npm run db:migrate               # create the tables
npm run db:seed                  # default settings + the first super admin (prints the password once)
npm run dev                      # http://localhost:3000
```

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Production build |
| `npm test` | Unit tests (Node's built-in test runner) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run db:studio` | Browse the database in Prisma Studio |

## Project structure

```
app/
  (marketing)/      public pages: landing, rules
  (auth)/           sign-in page and the login/logout server actions
  (player)/         signed-in player area: dashboard, matches, history, stats, leaderboard, notifications, profile
  admin/            admin area (admins and super admins only)
  globals.css       design tokens: colours, radius, shadows, motion
components/
  ui/               reusable building blocks: button, card, badge, field, table, dialog, toast, states, cards
  shell/            app shell: sidebar, top bar, mobile tab bar, navigation config
lib/
  auth/roles.ts     roles, permissions and protected paths (pure, shared with the browser)
  matches.ts        match statuses, labels and allowed transitions (pure)
  validation.ts     input rules (pure)
  ids.ts            player and match ID generation
  server/           server-only code: database client, session, auth guards, settings, queries
prisma/
  schema.prisma     database schema
  migrations/       SQL migrations (includes hand-written integrity rules)
  seed.ts           default settings and first super admin
proxy.ts            first gate: signed-out visitors never reach protected pages
tests/              unit tests
```

## Security model

- **Sessions.** The login cookie is encrypted and holds only the user ID and a session version. Role and
  account status are read from the database on every request, so a role change or suspension takes effect
  immediately.
- **Three layers of access control.** `proxy.ts` turns away visitors with no session; each layout calls
  `requireUser()` or `requireAdmin()`; server actions call `authorize(permission)`. Pages never trust a
  role sent by the browser.
- **Database integrity.** The database itself enforces unique match IDs, two slots per match, one result
  per match, one open dispute per match, the allowed order of match statuses, and audit logs that cannot be
  edited or deleted.
- **Real money is off.** `real_money_enabled` defaults to `false`. Entry fees, prizes and payouts must stay
  disabled until the operator has confirmed the applicable laws, age restrictions and payment-provider
  requirements.
- **Demo wallet.** The wallet prototype uses non-redeemable credits only. Its payment reference and QR panel
  are illustrations; screenshots are sample evidence for admin review. Match stakes, prizes and payout
  requests only change demo credits and never move money.

## What Milestone 1 includes

- Project structure, design system and reusable UI components.
- Responsive layouts: sidebar on desktop; top bar, slide-in menu and bottom tab bar on phones.
- Public landing and rules pages; sign-in page; player area and admin area with navigation.
- Full database schema (13 tables) with relationships, indexes and constraints.
- Login foundation: password hashing, encrypted sessions, sign-in and sign-out, login rate limiting.
- Roles (player, admin, super admin), account statuses and a permission table.
- Dashboard, statistics, leaderboard, history, notifications, profile and the admin overview read real
  data from the database. Sections whose features belong to later milestones say so and show no sample data.

Not in Milestone 1 (by design): registration, password reset and profile editing (Milestone 2), creating
and joining matches (Milestone 3), and everything after.

## What Milestone 2 includes

- Registration (always as a player), sign-in, sign-out, and "sign out on all devices".
- Password reset by a single-use emailed link that expires after 30 minutes; only a hash of the token is stored.
- Profile page: display name, username, external game name (stored separately from the username),
  profile picture upload, player ID, member-since date and account status.
- Name-change rules stored as settings: username once every 30 days, game name once a day, and the game
  name is locked while the player has an unfinished match.
- Profile pictures are checked by file content (PNG, JPG, WebP, up to 2 MB), stored outside the public
  folder in `storage/avatars`, and served only to signed-in users.
- Rate limits on sign-in, registration, password reset and password change.

Email: reset emails are sent over SMTP using the `SMTP_*` settings in `.env` (nodemailer). If SMTP is not
configured, Resend is used when `RESEND_API_KEY` and `EMAIL_FROM` are set; otherwise, in development only,
the email is printed in the server console.

## Notes for development

- This Next.js version has breaking changes from older releases. Read the guides in
  `node_modules/next/dist/docs/` before changing framework-level code (see `AGENTS.md`).
- With Cache Components enabled, anything that reads the session or the database must render inside a
  `<Suspense>` boundary. The player and admin layouts already provide one.
- If the project folder is synced by iCloud (it lives under `Desktop`), macOS can create duplicate files
  such as `file 2.ts` inside `.next`, which breaks the dev server. Deleting the `.next` folder fixes it.
# lodo-king-connecter
