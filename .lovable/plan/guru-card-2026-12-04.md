# Guru Card

Build a separate, mobile-first membership credit system under `/card`, matching Guru Designers’ light editorial style, copper accents, Plus Jakarta Sans and JetBrains Mono. Existing pages and routes remain unchanged.

## What members get
- A public `/card` landing page with tier savings, three-step explanation, application form, card-code login, terms and the required non-bank disclosure.
- A PIN-protected `/card/:code` dashboard with a branded digital card, QR code, live balance, funding requests, service shop, cart, order history and downloadable PNG card.
- Five failed PIN attempts lock access for 15 minutes; successful PIN checks issue short-lived member sessions.
- Manual bank-transfer top-ups with optional proof upload and clear pending-approval states.
- Member prices calculated from Bronze, Silver and Gold settings; insufficient balances block checkout and direct members to fund their card.

## What staff get
- A `/card/admin` dashboard protected by the existing authenticated admin role.
- Overview metrics, application approval/rejection and printable front/back cards.
- Top-up review with automatic bonus credit and tier upgrades.
- Member search, ledger inspection, freeze/unfreeze and note-required adjustments.
- Order status management, editable services/prices, bank details and tier rules.
- Phone-camera QR scanning and counter charges confirmed by the member’s PIN.

## Technical implementation
- Add the requested tables with RLS, admin grants, ledger immutability and seeded services/settings. Use Moniepoint MFB, Olayemi Awoyemi, account 9061989669 as the initial Nigerian transfer details.
- Add short-lived hashed member sessions and PIN lockout fields needed for secure access.
- Add edge functions for bcrypt PIN hashing, member sessions, applications, member data, funding and admin-only operations.
- Put purchases, approvals, bonuses, tier upgrades and adjustments in transactional database functions with row locking and non-negative balance checks.
- Add isolated card UI components and routes above the catch-all, plus focused tests for discounts, tiers, balances and purchase rules.
- Leave a clearly marked Paystack virtual-account/webhook integration point without enabling automatic payments.
- Verify the main application, funding, purchase and admin flows in the browser before completion.
