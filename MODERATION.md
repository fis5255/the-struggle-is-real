# Struggle Community: moderator guide (DRAFT for clinical and legal review)

Status: draft. Do not launch Community until a named person has read, adapted and approved this, and at least two humans can cover moderation.

## Roles
- **Lead moderator**: owns this guide, decides removals and bans, is the escalation contact.
- **Moderators (2+)**: review reports and the held queue, cover agreed hours. The chat is only open during staffed hours, or moderators check it at least daily and the room is clearly labelled "not monitored overnight".

## Daily routine
1. Open the Supabase Table Editor and the view `moderation_queue`. It lists **held** messages (the server holds anything with self-harm language or abusive wording until a person looks at it) and reported messages. Review all of them, held ones first: those are most likely to be someone at risk.
   - Approve: `update messages set held = false where id = '<id>';`
   - Remove: `update messages set hidden = true where id = '<id>';`
2. For each: leave it, or set `hidden = true`. Hide anything that breaks the house rules (bullying, shaming, medical advice, methods or details of self-harm, contact details, links, sexual content, adult/minor contact).
3. Repeat offenders: note the `author` id. Ban by adding the id to the `banned_authors` list once that table exists, or ask the developer to block it.
4. Delete nothing permanently. Hide, so there is a record. Messages auto-delete after 7 days.

## When someone may be at risk (most important)
Signs: says they plan to end their life, have means or a date, say goodbye, or describe an attempt in progress.
1. Hide the message if it contains methods. Do **not** argue, debate or analyze.
2. Reach out only through the chat room using a short, warm, pre-agreed message, for example: "I'm really glad you said something. You deserve support right now. In the US you can call or text 988 any time. If you're in immediate danger, call your local emergency number." (Adjust numbers to match the app's Help screen.)
3. You cannot identify or locate users (the app is anonymous by design). Do not try to. Do not promise confidentiality or rescue.
4. Log the event (date, room, message id, action) in a private incident record. The lead reviews it within 24 hours.
5. Moderators get support too: debrief after any serious event. Agree who covers if a moderator needs a break.

## Minors
The app asks users to confirm 18+, but anyone can tick a box. If a user appears to be under 18: hide their messages in that thread, use the same supportive message, and point to youth lines (for example Crisis Text Line, Kids Help Phone in Canada). Decide in advance with legal advice whether to keep the community 18+ only and how that is stated.

## Reports and appeals
Users can report and block inside the app. There is no appeal flow yet. Provide a contact address (to be set) in the privacy policy and in the app before launch.

## Before launch checklist
- [ ] Lead moderator named and trained
- [ ] 2+ moderators with defined coverage hours
- [ ] Clinician or crisis-service review of the at-risk script
- [ ] Legal review of rules, privacy policy and minors approach
- [ ] Contact address for complaints added to the app
- [ ] Test run with a small private group before public launch
