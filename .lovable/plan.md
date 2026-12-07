# Get the app working after the remix

The database has its tables (profiles, user_roles, request types, requests, approvals) but nothing creates a profile or role when someone signs up, so new accounts land on an empty screen.

## Steps
1. Account setup on sign-up: every new account automatically gets a profile and a default "employee" role.
2. First account becomes admin: the very first person to sign up gets the admin role, so you (signing up first) can manage the app. Later sign-ups stay regular users.
3. Starter request types: add a few common ones (Time off, Expense reimbursement, Equipment purchase, Access request) with a simple one-step manager approval, editable later from the admin area.
4. Check it end to end: sign up, confirm you land on the dashboard as admin, and submit a test request.

## Technical details
- Migration: `handle_new_user()` security-definer function plus trigger on `auth.users` insert, creating the `profiles` row and a `user_roles` row (`admin` if no admin exists yet, else default role). Backfill any existing users.
- Seed request types and approval steps in the same migration, idempotent.
- Test the trigger with a real sign-up in the browser.

## Not included (waits for your go-ahead)
- Deleting or resetting any data, branding or renaming the app.
