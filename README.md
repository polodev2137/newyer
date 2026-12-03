# Rezerwacje sylwestrowe

Next.js + Supabase. Wewnętrzny system dla obsługi.

## Start
1. Supabase → SQL Editor → wklej `supabase/schema.sql` → Run.
2. Supabase → Authentication → Providers → Email: wyłącz „Allow new users to sign up" i „Confirm email".
   Dodaj użytkowników: Authentication → Users → Add user (Auto Confirm).
3. `cp .env.local.example .env.local` i uzupełnij URL oraz anon/publishable key (Project Settings → API).
4. `npm run dev` → http://localhost:3000

## Deploy (Vercel)
Import repo, Root Directory = `app`, dodaj te same dwie zmienne środowiskowe.

## Konfiguracja
- `lib/config.ts` – nazwa wydarzenia, godziny rezerwacji, rozmiar mapy.
- Zestawy: zakładka „Zestawy". Układ sali: Mapa sali → „Edytuj układ".
