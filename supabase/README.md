# Supabase Integration Guide — ChronoAttend

ChronoAttend ships with a fully functional **Demo Mode** (`localStorage` persisted) so every screen works immediately with zero backend credentials.

## Connecting a live Supabase project

1. Create a new Supabase project.
2. Apply `supabase/migrations/001_init.sql` in the SQL Editor (or via `supabase db push`).
3. Create `.env.local` from `.env.example` and populate:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_DATA_PROVIDER=supabase`
4. **Never** put `SUPABASE_SERVICE_ROLE_KEY`, vendor API keys, or biometric webhook secrets in any `VITE_*` variable.
5. Configure Google OAuth and Email/Password providers in Supabase Auth.
6. Promote the first administrator account using a server-side SQL command (self-signup always defaults to `role = 'teacher'` and `approval_status = 'pending'`).

## Biometric Hardware Ingestion

- Deploy a Supabase Edge Function (`biometric-ingest`) that validates HMAC signatures or vendor API keys from `public.device_integrations` (service-role only).
- Normalize vendor payloads into `public.attendance_events` using the unique `idempotency_key` (`device_id::device_user_id::minute_bucket`).
- Never send or store raw fingerprint/face templates — only hardware-issued user IDs, UTC timestamps, direction hints, and verification method enums.
