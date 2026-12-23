# Shree Mukundam Studio

Private photography studio workspace for client records, bookings, scheduling,
billing, and delivery.

## Run locally

Use Node.js 24.24.0 for the combined stack. Run `npm ci` in all three
repositories and run `npm run dev:stack` from the backend repository.
Open `http://localhost:5181/studio/login`. Set the approved
`SHREE_DEV_OWNER_EMAIL` in the backend's ignored `.env` for first-owner
setup. The combined launcher captures setup and recovery links in the private
local mailbox documented in the backend README. With separately
configured authentication, Studio
automatically shows the email-only setup form if the database has no users,
or email/password sign-in if a user already exists. Use **Forgot password?**
for an existing account. The setup email opens the password form and signs
you in after saving. The host
must route direct visits to `/studio/*` to this SPA.
Set `VITE_PORTFOLIO_URL` to the public site's URL for access links that return
the Owner to the portfolio editor. Both frontends use the same Owner account.

The Studio uses password sign-in with the backend's `/api/workspace` session
endpoints. Leave `VITE_API_BASE_URL` unset or set it to `/api` for local
development. Vite forwards those URLs unchanged to `http://127.0.0.1:3001`
by default. Set `SHREE_DEV_API_TARGET` in the Vite process environment if
the local backend listens elsewhere. The backend's `STUDIO_ORIGIN` must
match the browser's Studio origin exactly. The production release builds
Studio with relative `/api` and serves it on the same HTTPS origin as the
backend. See the backend repository's `RENDER-SAME-ORIGIN.md` for details.

Studio loads live workspace records from the shared API. Quotes, bookings,
crew assignments, receipts, adjustments, vendor payments, deliverables, and
settings persist in MongoDB. Back up the database before deploying updates.
For an empty demo workspace, point a separate backend process at a different
`MONGODB_DB` and configure a test inbox to set up an isolated Owner. Production does not load
fictional records.

Team & Access lets the Owner grant and revoke editor sign-in. Editors begin
in Editing & Delivery and can only update their own assignments. Owners
confirm approval, printing and final delivery.

## Screens

| Studio area                                                | Routes and states                                                                                                           |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Studio Sign-in and Dashboard                               | `/studio/login` shows setup or sign-in automatically; `/dashboard`                                                          |
| First-time setup and password recovery                     | `/studio/forgot-password`, `/studio/set-password`, `/studio/reset-password`                                                 |
| Clients, Client Profile, Enquiries & Follow-ups            | `/clients`, `/clients/:id`, `/enquiries`                                                                                    |
| Bookings & Documents, New / Edit Estimate, Booking Details | `/bookings`, `/estimates/new`, `/estimates/:id/edit`, `/estimates/:id`, `/bookings/:id`                                     |
| Shoot Calendar                                             | `/calendar` switches from month to agenda on mobile; `/calendar/:id` opens shoot details and crew assignment                |
| Editing & Delivery                                         | `/delivery` and the delivery tab in Booking Details                                                                         |
| Payments & Outstanding, Expenses, Profit & Loss            | `/payments`, `/expenses`, `/profit-loss`                                                                                    |
| Studio Settings & Team Access                              | `/settings`                                                                                                                 |
| Document Preview                                           | `/documents/:id` shows the selected Estimate / Quotation, Booking Confirmation / Order Form, Final Bill, or Payment Receipt |

Stitch project 6448713366594553175 provides desktop and mobile designs for the
main workspace, plus the four A4 designs. Estimate detail, booking change
previews, delivery transitions, corrections and refunds reuse the nearest
Stitch screens and form treatments. A4 exports use a rendered PDF to retain
Gujarati glyph shaping. The Print action opens the browser's print dialog.

## Checks

Run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`,
and `npm run build`. Set `STUDIO_TEST_CHROME` to a Chrome or Chromium executable
to include the browser regression for popup layering, keyboard interaction,
and the exact values submitted by form controls.
