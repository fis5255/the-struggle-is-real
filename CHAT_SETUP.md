# Struggle Community chat: service setup

The app's Community feature is built but **hidden** until `CHAT_URL` in `app.js` is set to an `https://` URL.
Do not set it until the service below exists **and a moderation plan is staffed**.

## What the app expects (HTTP + JSON, CORS enabled for the site origin)

| Call | Body / query | Returns |
|---|---|---|
| `GET {CHAT_URL}/messages?room=<room>&since=<ms>` | rooms: anxious, low, lonely, latenight, wins | JSON array of `{id, room, handle, author, text, ts}` newer than `since`, oldest first, max 100 |
| `POST {CHAT_URL}/messages` | `{room, handle, author, text}` | 2xx on success |
| `POST {CHAT_URL}/reports` | `{room, messageId, reporter}` | 2xx on success |

The server must also (the app cannot enforce these on its own):
- Validate and cap text at 280 chars, rate-limit per IP and per `author`, reject links, emails and phone numbers again.
- Assign `id` and `ts` itself. Never trust the client for them.
- Hide a message after N reports (suggest 3) and queue it for human review.
- Keep no IP logs longer than needed for abuse handling. Delete messages after about 7 days.
- Run text through a moderation filter or API and hold flagged messages.

## Before launch (non-negotiable for a mental health community)
1. Named human moderators with coverage hours, and a written escalation plan for self-harm disclosures.
2. A policy for minors (the app asks users to confirm 18+; consider whether that is enough).
3. Legal and clinical review of the house rules and privacy policy.
4. Apple App Store: user-generated content needs reporting, blocking, and a way to contact the operator.
5. Update `privacy.html` to match what the service actually stores.

## Cheap ways to host it
A managed backend (for example Supabase or Firebase) with a small table `messages(id, room, handle, author, text, ts, hidden)` and a `reports` table, fronted by two functions for the endpoints above. Creating that account and deploying it is for the project owner to do.

## Deploy on Supabase (you do these steps; they use your own account)
1. Create a new project (pick a region near your users). Keep its database password in a password manager.
2. SQL Editor: paste `supabase/schema.sql` and run it. Then enable the `pg_cron` extension and run the commented `cron.schedule` line to delete chat after 7 days.
3. Edge Functions: create a function named `chat` and paste `supabase/functions/chat/index.ts`. Turn **Verify JWT off** for it (the app has no sign-in). Or from a terminal with the Supabase CLI: `supabase functions deploy chat --no-verify-jwt`.
4. Function secrets: set `IP_SALT` to a long random string. Leave `ALLOWED_ORIGIN` unset (defaults to https://fis5255.github.io).
5. Your chat address is `https://<project-ref>.supabase.co/functions/v1/chat`. Tell me that address (it is not a secret) and I will set `CHAT_URL` and publish. Do **not** share your service role key, database password or access tokens with me or anyone.
6. Moderation: use the `reported_messages` view in the Table Editor. Set `hidden = true` on bad messages. Messages are auto-hidden after 3 distinct reports.
