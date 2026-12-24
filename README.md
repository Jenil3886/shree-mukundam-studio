# Shree Mukundam Studio

Private photography studio workspace for client records, bookings, scheduling,
billing, and delivery.

## Run locally

Use Node.js 24.24.0. Copy `.env.example` to `.env` once and set
`VITE_API_BASE_URL=http://localhost:3001/api`. Set `VITE_PORTFOLIO_URL=http://localhost:5175` for links back to the website.

```sh
npm ci
npm run dev
```

Open `http://localhost:5181`. Start the API from its own repository and
MongoDB separately. Browser requests go directly to port 3001. Use
`localhost` consistently for the website, Studio and API so local
credentialed requests stay same-site. Set the browser origins in the backend
environment to match the actual frontend URLs.
The production static build uses relative `/api` through the Studio service’s external rewrite.
Use `npm run build:site` to package Studio and the existing private portfolio editor.
The release template and Render specification pin `WEBSITE_GIT_REF` to
`d18fde6409f91a653d2dcb57c7dc8e66415f3fcb`. Review this website revision with
the coordinated release. Render must supply this as an environment variable.
For a local packaging rehearsal, export it explicitly; the Node packaging script
does not load `.env` itself. Changing a template does not update Render’s saved settings.
The backend deployment guide documents staging gates and ordered rewrite rules. Use
[the production template](.env.production.example) for the hosted build.
Keep database, SMTP and Cloudinary credentials in the backend environment.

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

## System Health

The Owner can open Settings → System Health for verified service status,
backup history, backend version and measured document volume capacity. Use
Refresh for a new overview. Contact the Owner or operator to investigate an
unavailable dependency using the backend operations runbook.

## Checks

Run `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`,
and `npm run build`. Set `STUDIO_TEST_CHROME` to a Chrome or Chromium executable
to include the browser regression for popup layering, keyboard interaction,
and the exact values submitted by form controls.
