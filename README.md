# Expense Tracker

Personal expense tracker in Indian Rupees (₹) with real-time cloud sync.
Sign in with email/password and your transactions are stored per-user in
Firestore (`ownerId == your UID`), so nobody else can see them.

Features: a simple home screen with this month's total up front and a
date-grouped expense list (Today / Yesterday / date), add/edit/delete
expenses, categories and payment methods, and search + category/payment/
date filters, sorting and CSV export tucked behind a "Search & filters"
toggle.

## Stack

React 19 + TypeScript + Vite 6 + Tailwind CSS 4, Firebase Auth +
Firestore, lucide-react icons. Deployed to GitHub Pages
(`base: '/Expense-Tracker/'` in `vite.config.ts`).

## Run locally

```bash
npm ci
npm run dev      # http://localhost:3000
npm run lint     # tsc --noEmit
npm test         # unit tests for utils (node:test via tsx)
npm run build    # production build into dist/
npm run preview  # preview the production build
```

## Firebase setup

The app reads its Firebase web config from `firebase-applet-config.json`
(checked in; web API keys are not secrets, access is controlled by
Firestore rules). To use your own Firebase project:

1. Create a Firebase project, enable **Authentication → Email/Password**
   and **Cloud Firestore**.
2. Replace the values in `firebase-applet-config.json` with your project's
   web app config.
3. Deploy the security rules — the rules file in this repo does nothing
   until it is deployed:

   ```bash
   firebase deploy --only firestore:rules
   ```

   Rules enforce owner-only access on the `transactions` collection plus
   field validation (amount > 0 and ≤ ₹1,00,00,000, title ≤ 120 chars,
   `ownerId`/`createdAt` immutable on update). Limits mirror
   `src/utils/validation.ts`; keep the two in sync.

## Data model

Each document in `transactions`: `ownerId`, `title`, `amount` (INR,
positive), `category`, `date` (`YYYY-MM-DD`, the expense's own date),
`paymentMethod`, `notes`, `currency: 'INR'`, `createdAt` (creation
timestamp, never changes on edit), `updatedAt` (last edit).
