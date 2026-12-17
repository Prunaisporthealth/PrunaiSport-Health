# Prunai sportcenter

Public visitors can check availability for today or a future date and book open slots without an account. Successful bookings reserve the selected slots immediately. Team names appear on the public schedule; required phone numbers are only visible to authenticated staff. The page refreshes every 30 seconds. Bookings do not collect payments or slips.

Team names are stored as plain text so Google Sheets does not interpret formula-like names as formulas.

## Deploy the Google Apps Script

The frontend requires the updated `Code.gs` in the spreadsheet's bound Apps Script project. Do this before publishing the frontend:

1. Back up the spreadsheet and replace the old Apps Script code with [`Code.gs`](./Code.gs). Existing sheet columns and rows are preserved; the script adds a `publicName` column.
2. In the Apps Script editor, run `setupAdminAccount` and set a staff email and a password of at least 12 characters. There is no default admin password.
3. Deploy a new web-app version that executes as the spreadsheet owner and allows public access. Public access is required for visitors to check availability; staff changes still require a server-verified admin session.
4. If Google gives the deployment a different URL, update `GAS_URL` in [`src/App.jsx`](./src/App.jsx), then deploy the frontend.

Legacy booking names are not shown publicly. A staff member must explicitly set a public team name before it appears. Existing payment, slip, and contact data remain in the spreadsheet/Drive and are not returned by the new public API or deleted. Public bookings are limited to five accepted bookings per phone number per hour; this basic limit does not prevent coordinated spam.

**Important:** Until the old Apps Script deployment is replaced, its old endpoints may still expose private booking data and accept unauthenticated changes. Do not publish the new frontend against the old script; replace and redeploy the Apps Script first.

## Development

```sh
npm install
npm run dev
npm test
npm run lint
npm run build
```
