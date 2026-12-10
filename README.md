# Shree Mukundam Studio

Private photography studio workspace for client records, bookings, scheduling,
billing, and delivery.

## Run locally

Use Node.js 22.18 or later. Run `npm ci`, copy `.env.example` to `.env.local`,
and start the shared backend with `npm run dev` from its own repository.
Provision the Owner using `npm run studio:owner` in the backend directory,
then run `npm run dev` here and open `http://localhost:5181/studio/login`.

The Studio uses password sign-in with the backend's `/api/workspace` session
endpoints. Set `VITE_API_BASE_URL` to the API URL including `/api`. Set the
backend's `STUDIO_ORIGIN` to the exact Studio URL. Keep the frontend and API
on the same hostname locally. For production, use HTTPS on same-site hosts
or proxy `/api` to the backend from the Studio origin.

Studio loads live workspace records from the shared API. Quotes, bookings,
crew assignments, receipts, adjustments, vendor payments, deliverables, and
settings persist in MongoDB. Back up the database before deploying updates.
For an empty demo workspace, point a separate backend process at a different
`MONGODB_DB` and provision an isolated Owner. Production does not load
fictional records.

Team & Access lets the Owner grant and revoke editor sign-in. Editors begin
in Editing & Delivery and can only update their own assignments. Owners
confirm approval, printing and final delivery.

## Screens

| Studio area                                                | Routes and states                                                                                                           |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Studio Sign-in and Dashboard                               | `/studio/login` with email and password; `/dashboard`                                                                       |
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

`npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run build`.
