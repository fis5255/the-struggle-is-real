// Struggle Community API (Supabase Edge Function, Deno).
// Routes (relative to .../functions/v1/chat):
//   GET  /messages?room=&since=   POST /messages   POST /reports
// Deploy with JWT verification OFF (the app has no sign-in): supabase functions deploy chat --no-verify-jwt
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? 'https://fis5255.github.io';
const HIDE_AFTER = 3;           // distinct reporters before a message is auto-hidden
const MAX_PER_MINUTE = 6;       // per author
const MAX_PER_MINUTE_IP = 20;   // per network
const ROOMS = ['anxious', 'low', 'lonely', 'latenight', 'wins'];
function secretKey(): string {
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'); const f = k.default ?? Object.values(k)[0]; if (typeof f === 'string') return f; } catch (_) { /* fall through */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}
const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey());

const cors = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Vary': 'Origin',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Held for a human moderator before anyone else can see it: possible risk to the writer, or abuse.
const RISK = new RegExp([
  'kill(ing)? myself', 'suicid\\w*', 'end (it all|my life)', 'ending my life', 'want(ed)? to die', 'wanna die',
  "(don'?t|do not) want to (be here|live|exist|be alive|wake up)", 'better off (dead|without me)',
  '(hurt|harm|cut) myself', 'self[- ]?harm', 'no reason to (live|go on)', "can'?t go on", 'take my own life',
  'no point (in )?(living|going on|being here)', 'not worth living', 'wish i (was|were) dead',
  "(nobody|no one) would (even )?miss me", "can'?t (do this|take this|take it) anymore",
].join('|'), 'i');
const ABUSE = /\b(kill yourself|kys|go die|you should die|nobody cares about you|shut up|idiot|loser|stupid|worthless|pathetic|attention[- ]?seeker|faking it|just get over it)\b/i;
const needsReview = (t: string) => RISK.test(t.replace(/[‘’ʼ]/g, "'")) || ABUSE.test(t);

// Same rule as the app. The server must not trust the client.
const unsafe = (t: string) =>
  /https?:|www\.|\.(com|net|org|io|me|co|gg)\b|@\w|\b\d[\d\s().-]{6,}\d\b|\b(snap|insta|kik|telegram|discord|whatsapp)\w*\b/i.test(t);

async function ipHash(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
  const salt = Deno.env.get('IP_SALT') ?? 'change-me';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ip));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.headers.get('origin') && req.headers.get('origin') !== ORIGIN) return json({ error: 'origin' }, 403);
  const path = new URL(req.url).pathname.replace(/^.*\/chat/, '');
  const url = new URL(req.url);

  if (req.method === 'GET' && path === '/messages') {
    const room = url.searchParams.get('room') ?? '';
    const since = Number(url.searchParams.get('since') ?? 0) || 0;
    if (!ROOMS.includes(room)) return json({ error: 'room' }, 400);
    const { data, error } = await db.from('messages')
      .select('id,room,handle,author,text,ts').eq('room', room).eq('hidden', false).eq('held', false)
      .gt('ts', since).order('ts', { ascending: true }).limit(100);
    if (error) return json({ error: 'db' }, 500);
    return json(data);
  }

  if (req.method === 'POST' && path === '/messages') {
    let b: any; try { b = await req.json(); } catch { return json({ error: 'json' }, 400); }
    const text = typeof b.text === 'string' ? b.text.trim() : '';
    if (!ROOMS.includes(b.room) || !/^[A-Za-z0-9]{3,24}$/.test(b.handle ?? '') ||
        !/^[a-z0-9]{8,40}$/.test(b.author ?? '') || text.length < 1 || text.length > 280) return json({ error: 'invalid' }, 400);
    if (unsafe(text)) return json({ error: 'not allowed' }, 422);
    const ip = await ipHash(req);
    const minuteAgo = Date.now() - 60_000;
    const [a, i] = await Promise.all([
      db.from('messages').select('id', { count: 'exact', head: true }).eq('author', b.author).gt('ts', minuteAgo),
      db.from('messages').select('id', { count: 'exact', head: true }).eq('ip_hash', ip).gt('ts', minuteAgo),
    ]);
    if ((a.count ?? 0) >= MAX_PER_MINUTE || (i.count ?? 0) >= MAX_PER_MINUTE_IP) return json({ error: 'slow down' }, 429);
    const held = needsReview(text);
    const { error } = await db.from('messages').insert({ room: b.room, handle: b.handle, author: b.author, text, ip_hash: ip, held });
    if (error) return json({ error: 'db' }, 500);
    return json({ ok: true, held }, 201);
  }

  if (req.method === 'POST' && path === '/reports') {
    let b: any; try { b = await req.json(); } catch { return json({ error: 'json' }, 400); }
    if (!/^[0-9a-f-]{36}$/.test(b.messageId ?? '') || !/^[a-z0-9]{8,40}$/.test(b.reporter ?? '')) return json({ error: 'invalid' }, 400);
    await db.from('reports').upsert({ message_id: b.messageId, reporter: b.reporter }, { onConflict: 'message_id,reporter', ignoreDuplicates: true });
    const { count } = await db.from('reports').select('id', { count: 'exact', head: true }).eq('message_id', b.messageId);
    if ((count ?? 0) >= HIDE_AFTER) await db.from('messages').update({ hidden: true }).eq('id', b.messageId);
    return json({ ok: true });
  }

  return json({ error: 'not found' }, 404);
});
