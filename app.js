'use strict';
/* Struggle: private mood tracker, journal and coping toolkit.
   All data lives in this browser's localStorage. Nothing is sent anywhere. */

const KEY = 'struggle.v1';
/* Optional "support Struggle" link shown in More. Leave empty to hide the card.
   Set it to your own donation page (it must start with https://). */
const DONATE_URL = '';
/* Peer chat. Empty = the Community feature is hidden. Set to the https base URL of a chat service
   that follows CHAT_SETUP.md (never launch without moderation in place). */
const CHAT_URL = '';
const MOODS = [
  { v: 1, e: '😣', l: 'Awful' },
  { v: 2, e: '😕', l: 'Low' },
  { v: 3, e: '😐', l: 'Okay' },
  { v: 4, e: '🙂', l: 'Good' },
  { v: 5, e: '😄', l: 'Great' },
];
const FEELINGS = ['Anxious', 'Sad', 'Angry', 'Tired', 'Lonely', 'Overwhelmed', 'Calm', 'Hopeful', 'Grateful', 'Numb'];
const PROMPTS = [
  'What is weighing on you most right now?',
  'What is one small thing that went okay today?',
  'What would you say to a friend feeling this way?',
  'What do you need most in the next hour?',
  'Name one thing you handled that was hard.',
  'What is one thing you can let go of tonight?',
];

/* Crisis lines by region. Buttons are [label, href, isPrimary].
   Checked against each organisation's own website on 2026-12-11: US 988, Crisis Text Line (US),
   Veterans Crisis Line, Canada 988, Samaritans (UK and Ireland), Shout, Lifeline and Suicide Call Back
   Service (Australia), 1737 (NZ). Removed because they could not be confirmed: Canada 741741 (the
   official page lists a different Canadian number) and Ireland's 50808 text service.
   Re-check every number before each release. */
const REGIONS = {
  US: { name: 'United States', emergency: '911', lines: [
    { t: '988 Suicide & Crisis Lifeline', n: 'Free, 24/7. Call or text 988.', b: [['Call 988', 'tel:988', 1], ['Text 988', 'sms:988']] },
    { t: 'Crisis Text Line', n: 'Text HOME to 741741, 24/7.', b: [['Text 741741', 'sms:741741?&body=HOME']] },
    { t: 'Veterans Crisis Line', n: 'Dial 988, then press 1. Or text 838255.', b: [['Text 838255', 'sms:838255']] },
  ] },
  CA: { name: 'Canada', emergency: '911', lines: [
    { t: '988 Suicide Crisis Helpline', n: '24/7. Call or text 988.', b: [['Call 988', 'tel:988', 1], ['Text 988', 'sms:988']] },
    { t: 'Kids Help Phone', n: 'For young people. Text 686868. Check kidshelpphone.ca for the current keyword.', b: [['Text 686868', 'sms:686868']] },
  ] },
  GB: { name: 'United Kingdom', emergency: '999', lines: [
    { t: 'Samaritans', n: 'Free, 24/7. Call 116 123.', b: [['Call 116 123', 'tel:116123', 1]] },
    { t: 'Shout', n: 'Free, 24/7 text support. Text SHOUT to 85258.', b: [['Text 85258', 'sms:85258?&body=SHOUT']] },
  ] },
  IE: { name: 'Ireland', emergency: '112 or 999', lines: [
    { t: 'Samaritans', n: 'Free, 24/7. Call 116 123.', b: [['Call 116 123', 'tel:116123', 1]] },
  ] },
  AU: { name: 'Australia', emergency: '000', lines: [
    { t: 'Lifeline', n: '24/7. Call 13 11 14, or text 0477 13 11 14.', b: [['Call 13 11 14', 'tel:131114', 1], ['Text', 'sms:0477131114']] },
    { t: 'Suicide Call Back Service', n: 'Free counselling by phone, 24/7. Call 1300 659 467.', b: [['Call', 'tel:1300659467']] },
  ] },
  NZ: { name: 'New Zealand', emergency: '111', lines: [
    { t: '1737', n: 'Free call or text 1737, 24/7. Brief emotional support with trained counsellors.', b: [['Call 1737', 'tel:1737', 1], ['Text 1737', 'sms:1737']] },
  ] },
};

const PLAN_FIELDS = [
  { k: 'warning', l: 'My warning signs', h: 'Thoughts, feelings or situations that tell me things are getting worse' },
  { k: 'coping', l: 'Things I can do on my own', h: 'Ways to calm down or take my mind off things' },
  { k: 'people', l: 'People and places that help me feel less alone', h: 'Friends, family, or places where I can be around others' },
  { k: 'help', l: 'People I can ask for help', h: 'Names and phone numbers' },
  { k: 'safe', l: 'Making my space safer', h: 'Steps I can take to stay safe' },
  { k: 'reasons', l: 'What matters to me', h: 'Reasons to keep going' },
];

/* Soft check for worrying language. It only ever offers support; it never blocks or judges. */
const CRISIS_PATTERN = new RegExp([
  'kill(ing)? myself', 'suicid\\w*', 'end (it all|my life)', 'ending my life', 'want(ed)? to die', 'wanna die',
  "(don'?t|do not) want to (be here|live|exist|be alive|wake up)", 'better off (dead|without me)',
  '(hurt|harm|cut) myself', 'self[- ]?harm', 'no reason to (live|go on)', "can'?t go on", 'take my own life',
  'no point (in )?(living|going on|being here)', 'not worth living', 'wish i (was|were) dead',
  "wish i (was|were)n'?t (here|alive|born)", "(nobody|no one) would (even )?miss me",
  "can'?t (do this|take this|take it) anymore",
].join('|'), 'i');
/* iPhone keyboards type curly apostrophes, so normalise them before matching. */
const CRISIS_RE = { test: t => CRISIS_PATTERN.test(String(t).replace(/[‘’ʼ]/g, "'")) };

/* ---------- storage ---------- */
/* Rebuild a clean data object from untrusted input (storage or a restored file).
   Bad entries are dropped so one corrupt record can never break the app. */
function clean(d) {
  const out = { moods: [], journal: [] };
  if (!d || typeof d !== 'object') return out;
  const num = x => typeof x === 'number' && isFinite(x);
  const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
  (Array.isArray(d.moods) ? d.moods : []).forEach(m => {
    if (m && Number.isInteger(m.mood) && m.mood >= 1 && m.mood <= 5 && num(m.ts)) {
      out.moods.push({
        id: str(m.id, 40) || uid(), ts: m.ts, mood: m.mood,
        feelings: (Array.isArray(m.feelings) ? m.feelings : [])
          .filter(f => typeof f === 'string').slice(0, 20).map(f => f.slice(0, 40)),
        note: str(m.note, 1000),
      });
    }
  });
  (Array.isArray(d.journal) ? d.journal : []).forEach(j => {
    if (j && typeof j.text === 'string' && j.text && num(j.ts)) {
      out.journal.push({ id: str(j.id, 40) || uid(), ts: j.ts, prompt: str(j.prompt, 200), text: str(j.text, 10000) });
    }
  });
  const c = d.contact;
  if (c && typeof c.name === 'string' && typeof c.phone === 'string' &&
      c.name.trim() && /^[+\d][\d\s().-]{2,29}$/.test(c.phone.trim())) {
    out.contact = { name: c.name.trim().slice(0, 60), phone: c.phone.trim() };
  }
  if (d.plan && typeof d.plan === 'object') {
    const plan = {};
    PLAN_FIELDS.forEach(f => { const v = str(d.plan[f.k], 1500).trim(); if (v) plan[f.k] = v; });
    if (Object.keys(plan).length) out.plan = plan;
  }
  if (Array.isArray(d.helps)) {
    const hs = d.helps.filter(h => typeof h === 'string' && h.trim()).map(h => h.trim().slice(0, 100)).slice(0, 20);
    if (hs.length) out.helps = hs;
  }
  if (d.prefs && typeof d.prefs === 'object') {
    const p = d.prefs, o = {};
    if (p.text === 'large' || p.text === 'xlarge') o.text = p.text;
    if (p.reduceMotion === true) o.reduceMotion = true;
    if (p.contrast === true) o.contrast = true;
    if (p.quickExit === true) o.quickExit = true;
    if (Object.keys(o).length) out.prefs = o;
  }
  const lk = d.lock;
  if (lk && typeof lk.salt === 'string' && typeof lk.hash === 'string' && lk.salt.length <= 64 &&
      lk.hash.length <= 96 && /^[A-Za-z0-9+/=]+$/.test(lk.salt + lk.hash)) {
    out.lock = { salt: lk.salt, hash: lk.hash };
    if (lk.bio === true) out.lock.bio = true;
  }
  const rm = d.reminder;
  if (rm && Number.isInteger(rm.h) && Number.isInteger(rm.m) && rm.h >= 0 && rm.h < 24 && rm.m >= 0 && rm.m < 60) out.reminder = { h: rm.h, m: rm.m };
  if (typeof d.region === 'string' && (REGIONS[d.region] || d.region === 'OTHER')) out.region = d.region;
  if (d.seenWelcome === true) out.seenWelcome = true;
  if (d.tipDismissed === true) out.tipDismissed = true;
  if (d.voiceConsent === true) out.voiceConsent = true;
  const ch = d.chat;
  if (ch && typeof ch === 'object') {
    const c = {};
    if (ch.agreed === true) c.agreed = true;
    if (typeof ch.handle === 'string' && /^[A-Za-z0-9]{3,24}$/.test(ch.handle)) c.handle = ch.handle;
    if (typeof ch.id === 'string' && /^[a-z0-9]{8,40}$/.test(ch.id)) c.id = ch.id;
    if (Array.isArray(ch.blocked)) c.blocked = ch.blocked.filter(x => typeof x === 'string' && /^[a-z0-9]{8,40}$/.test(x)).slice(0, 500);
    if (Object.keys(c).length) out.chat = c;
  }
  if (typeof d.name === 'string' && d.name.trim()) out.name = d.name.trim().slice(0, 30);
  if (num(d.lastBackup)) out.lastBackup = d.lastBackup;
  return out;
}
function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); }
  catch (e) { return { moods: [], journal: [] }; }
}
let db = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); return true; }
  catch (e) { alert('Could not save. Your browser storage may be full or blocked.'); return false; }
}

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function dayKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function fmt(ts) {
  return new Date(ts).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function region() {
  if (db.region && (REGIONS[db.region] || db.region === 'OTHER')) return db.region;
  const part = (navigator.language || '').split('-')[1];
  const r = part && part.toUpperCase();
  return REGIONS[r] ? r : 'OTHER';
}
function hasPlan() { return !!(db.plan && Object.keys(db.plan).length); }

/* ---------- Native iOS extras (do nothing in a normal browser) ----------
   The App Store build wraps this page with Capacitor. Plugins are reached through the bridge. */
const NATIVE = !!(window.Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform());
const _plugins = {};
function plugin(name) {
  if (!NATIVE || !Capacitor.registerPlugin) return null;
  if (!_plugins[name]) { try { _plugins[name] = Capacitor.registerPlugin(name); } catch (e) { _plugins[name] = null; } }
  return _plugins[name];
}
/* Gentle taps for small moments. kind: 'light' | 'success' */
function buzz(kind) {
  const h = plugin('Haptics'); if (!h) return;
  try { if (kind === 'success') h.notification({ type: 'SUCCESS' }); else h.impact({ style: 'LIGHT' }); } catch (e) { /* ignore */ }
}
const REMINDER_ID = 4101;
async function setReminder(h, m) {
  const n = plugin('LocalNotifications'); if (!n) return false;
  try {
    const perm = await n.requestPermissions();
    if (perm.display !== 'granted') return false;
    await n.cancel({ notifications: [{ id: REMINDER_ID }] });
    /* Deliberately vague: nothing private shows on a lock screen. */
    await n.schedule({ notifications: [{ id: REMINDER_ID, title: 'Struggle', body: 'A quiet moment to check in, if you want one.',
      schedule: { on: { hour: h, minute: m }, allowWhileIdle: true } }] });
    return true;
  } catch (e) { return false; }
}
async function clearReminder() {
  const n = plugin('LocalNotifications'); if (!n) return;
  try { await n.cancel({ notifications: [{ id: REMINDER_ID }] }); } catch (e) { /* ignore */ }
}
async function bioAvailable() {
  const b = plugin('BiometricAuthNative'); if (!b) return false;
  try { return !!(await b.checkBiometry()).isAvailable; } catch (e) { return false; }
}
async function bioUnlock() {
  const b = plugin('BiometricAuthNative'); if (!b) return false;
  try { await b.authenticate({ reason: 'Unlock Struggle', cancelTitle: 'Use PIN', allowDeviceCredential: false }); return true; }
  catch (e) { return false; }
}

/* ---------- router ---------- */
let current = 'today';
let cleanup = null;
let care = false; // show the gentle "support is here" note after worrying language
let rendered = false;
let editingJ = null; // id of the journal entry being edited
let thanks = 0;      // mood just saved, so Today can say thank you once
function go(tab) {
  if (cleanup) { cleanup(); cleanup = null; }
  stopMic();
  current = tab; rendered = true;
  if (tab !== 'journal') { editingJ = null; jQuery = ''; jLimit = 15; }
  if (tab !== 'today') mLimit = 5;
  if (tab !== 'talk') convo.a = [];
  const hl = tab === 'plan' ? 'help' : tab === 'summary' ? 'more' : tab === 'hard' ? 'today' : (tab === 'vent' || tab === 'talk' || tab === 'community') ? 'cope' : tab;
  document.querySelectorAll('.tabs button').forEach(b => {
    const on = b.dataset.tab === hl;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  if (!db.seenWelcome && tab === 'today') viewWelcome();
  else ({ today: viewToday, journal: viewJournal, cope: viewCope, help: viewHelp, plan: viewPlan, summary: viewSummary, vent: viewVent, talk: viewTalk, community: viewCommunity, hard: viewHard, more: viewMore }[tab] || viewToday)();
  window.scrollTo(0, 0);
  view.focus({ preventScroll: true });
}
document.querySelectorAll('[data-tab]').forEach(el =>
  el.addEventListener('click', e => { e.preventDefault(); go(el.dataset.tab); }));
function wireLinks() {
  view.querySelectorAll('[data-tab]:not(button)').forEach(el =>
    el.addEventListener('click', e => { e.preventDefault(); go(el.dataset.tab); }));
}

/* ---------- Welcome (first run) ---------- */
function viewWelcome() {
  view.innerHTML = `
    <h2>Welcome to Struggle</h2>
    <div class="card">
      <p style="font-size:1.2rem;line-height:1.4"><strong>Struggling is human. You don't have to do it alone.</strong></p>
      <p>A quiet place to check in with yourself, write things down, and find ways to feel a little steadier.</p>
      <ul class="plain">
        <li><strong>Private.</strong> Everything stays on this device. No account, no uploads.</li>
        <li><strong>Not therapy.</strong> Struggle is a self-help tool, not medical care or emergency help.</li>
        <li><strong>Help is always close.</strong> The orange <em>Need help now?</em> button at the top opens crisis lines and your safety plan from any screen.</li>
      </ul>
      <label for="wName" class="muted">What should we call you? (optional, stays on this device)</label>
      <input type="text" id="wName" maxlength="30" autocomplete="off">
      <div class="row" style="margin-top:14px">
        <button class="primary" id="start">Get started</button>
        <button id="wHelp">See where to get help</button>
      </div>
    </div>`;
  const finish = dest => {
    const v = $('#wName').value.trim();
    if (v) db.name = v.slice(0, 30);
    db.seenWelcome = true; save(); go(dest);
  };
  $('#start').addEventListener('click', () => finish('today'));
  $('#wHelp').addEventListener('click', () => finish('help'));
}

/* ---------- gentle notes ---------- */
function careBanner() {
  if (!care) return '';
  return `<div class="banner" role="status">
    <p><strong>Thank you for writing that down.</strong> It sounds like you're carrying a lot of pain right now. You don't have to handle it alone.</p>
    <div class="row">
      <button class="primary" data-care="help">See ways to get support</button>
      ${hasPlan() ? '<button data-care="plan">Open my safety plan</button>' : ''}
      <button data-care="dismiss">Not right now</button>
    </div></div>`;
}
function patternNote() {
  const last = db.moods.slice().sort((a, b) => a.ts - b.ts).slice(-3);
  if (last.length < 3 || !last.every(m => m.mood <= 2)) return '';
  if (new Set(last.map(m => dayKey(new Date(m.ts)))).size < 2) return '';
  if (Date.now() - last[2].ts > 3 * 864e5) return '';
  return `<div class="banner">The last few check-ins have been hard, and that's real. Talking with someone you trust, or a professional, can help. <a href="#help" data-tab="help">See ways to get support</a>.</div>`;
}
/* Warmth, not pressure: no streaks, no guilt, no countdowns. */
const IDEAS = [
  'Drink a glass of water and notice how it feels.',
  'Step outside for two minutes, even just to the doorway.',
  'Send someone a simple "thinking of you."',
  'Unclench your jaw and drop your shoulders. Do it now.',
  'Do one small task you have been putting off, for just five minutes.',
  'Listen to one song all the way through.',
  'Find three things around you that you like the look of.',
  'Eat something, even a small snack. Minds work better when fed.',
  'Write one sentence about how today is going.',
  'Stretch your arms overhead and take three slow breaths.',
  'Tidy one tiny spot: a desk corner, a shelf, a drawer.',
  'Talk to yourself the way you would talk to a friend.',
  'Look at the sky for a minute.',
  'If you can, go to bed a little earlier tonight.',
];
function greeting() {
  const h = new Date().getHours();
  const p = h < 5 ? 'Hello' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return esc(p + (db.name ? ', ' + db.name : ''));
}
function ideaCard() {
  const i = Math.floor(Date.now() / 864e5) % IDEAS.length;
  return `<div class="card"><h3>A gentle idea for today</h3><p>${esc(IDEAS[i])}</p></div>`;
}
/* Original words of encouragement (no misattributed quotes). Honest, never "just be positive". */
const QUOTES = [
  'You do not have to feel okay to deserve care.',
  'Hard days are not the same as a hard life. This one will pass.',
  'Small steps still count as moving.',
  'You have survived every bad day so far. That is a real record.',
  'Rest is not giving up. It is how you keep going.',
  'It is okay to ask for help. Needing people is part of being one.',
  'Feelings are weather, not the whole sky.',
  'You are allowed to take up space, even on a quiet day.',
  'Progress is rarely a straight line. Dips do not erase it.',
  'Be as patient with yourself as you would be with someone you love.',
  'You do not have to figure out the whole year today. Just the next hour.',
  'Doing the bare minimum on a hard day is still doing something.',
  'Your worth is not measured by how productive you were.',
  'Being gentle with yourself is a skill. Practice it.',
  'Not every thought is true just because it is loud.',
  'Reaching out takes courage. You already showed some by being here.',
  'Healing is not tidy. Messy counts.',
  'You can feel two things at once: tired and hopeful, sad and grateful.',
  'One breath at a time is a perfectly good plan.',
  'The fact that you are trying says something good about you.',
  'Some days the win is simply getting through. That is enough.',
  'You are more than your worst moments.',
  'It is okay to start again as many times as you need.',
  'Asking "what do I need right now?" is a kind question.',
];
let quoteOffset = 0;
function quoteIndex() {
  return (Math.floor(Date.now() / 864e5) * 7 + quoteOffset) % QUOTES.length;
}
function quoteCard() {
  return `<div class="card soft"><h3>Something to hold onto</h3>
    <p id="quoteText" class="quote" aria-live="polite">${esc(QUOTES[quoteIndex()])}</p>
    <div class="row"><button id="nextQuote" type="button">Another one</button></div></div>`;
}
function daysShown() {
  const keys = new Set(db.moods.map(m => dayKey(new Date(m.ts))));
  let n = 0;
  for (let i = 0; i < 14; i++) { const d = new Date(); d.setDate(d.getDate() - i); if (keys.has(dayKey(d))) n++; }
  return n ? `<p class="muted">You showed up on ${n} of the last 14 days. Every one counts.</p>` : '';
}
function thanksCard() {
  const m = thanks; thanks = 0;
  if (!m) {
    const times = db.moods.map(x => x.ts).concat(db.journal.map(x => x.ts));
    if (times.length && Date.now() - Math.max(...times) > 3 * 864e5) {
      return '<div class="card warm"><p><strong>Welcome back.</strong> No pressure and nothing to catch up on. Glad you are here.</p></div>';
    }
    return '';
  }
  if (m <= 2) {
    const hs = (db.helps || []).slice(0, 3);
    return `<div class="card warm"><p><strong>Thank you for checking in.</strong> Hard days count too, and you showed up for yourself.</p>
      ${hs.length ? `<p class="muted">Something that has helped before: ${hs.map(esc).join(', ')}.</p>` : ''}
      <div class="row"><a class="btn primary" href="#cope" data-tab="cope">Try a short exercise</a>
      <a class="btn" href="#help" data-tab="help">Support options</a></div></div>`;
  }
  if (m === 3) return '<div class="card warm"><p><strong>Thanks for checking in.</strong> Steady is a fine place to be.</p></div>';
  return `<div class="card warm"><p><strong>Glad to hear it.</strong> Noticing the good days helps on the harder ones.</p>
    <a class="btn" href="#journal" data-tab="journal">Write down what went well</a></div>`;
}
function installTip() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const installed = navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  if (db.tipDismissed || !ios || installed) return '';
  return `<div class="banner"><p><strong>Keep your entries safer.</strong> In Safari, tap the Share button, then <strong>Add to Home Screen</strong>. Safari can erase data from websites you only visit now and then, but not from installed apps.</p>
    <button data-tip>Got it</button></div>`;
}
function weekCard() {
  const now = Date.now(), wk = 7 * 864e5;
  const cur = db.moods.filter(m => m.ts > now - wk);
  const prev = db.moods.filter(m => m.ts <= now - wk && m.ts > now - 2 * wk);
  if (cur.length < 3) return '';
  const avg = a => a.reduce((x, m) => x + m.mood, 0) / a.length;
  const a = avg(cur);
  const fc = {};
  cur.forEach(m => m.feelings.forEach(f => { fc[f] = (fc[f] || 0) + 1; }));
  const top = Object.entries(fc).sort((x, y) => y[1] - x[1])[0];
  let cmp = '';
  if (prev.length >= 3) {
    const d = a - avg(prev);
    cmp = Math.abs(d) < 0.3 ? ' That is about the same as the week before.'
      : d > 0 ? ' That is a little higher than the week before.' : ' That is a little lower than the week before.';
    cmp += ' Weeks vary, and both are okay.';
  }
  return `<div class="card"><h3>Your week</h3>
    <p>You checked in <strong>${cur.length}</strong> times. Your average mood was <strong>${a.toFixed(1)}</strong> out of 5.${cmp}</p>
    ${top ? `<p class="muted">The feeling you mentioned most: ${esc(top[0])}.</p>` : ''}
    <p class="muted">Showing up for yourself counts, whatever the numbers say.</p></div>`;
}

/* ---------- Today / mood ---------- */
function viewToday() {
  let mood = 0;
  const feelings = new Set();
  view.innerHTML = `
    <p class="greet">${greeting()}</p>
    <h2>How are you doing?</h2>
    <p><a class="btn hardbtn" href="#hard" data-tab="hard">It's a hard day. Just help me through it.</a></p>
    ${lowToday() ? gotThroughCard() : ''}
    ${thanksCard()}${careBanner()}${patternNote()}${installTip()}
    <div class="card">
      <div class="moods" role="group" aria-label="Mood">
        ${MOODS.map(m => `<button data-v="${m.v}" aria-pressed="false"><span class="e" aria-hidden="true">${m.e}</span>${m.l}</button>`).join('')}
      </div>
      <p class="muted">What's in the mix? (optional)</p>
      <div class="tags" role="group" aria-label="Feelings">
        ${FEELINGS.map(f => `<button data-f="${f}" aria-pressed="false">${f}</button>`).join('')}
      </div>
      <label for="note" class="muted">A note (optional)</label>
      <textarea id="note" maxlength="1000" placeholder="Anything you want to remember about today"></textarea>
      ${micButton('note')}
      <div class="row" style="margin-top:12px"><button class="primary" id="saveMood">Save check-in</button></div>
      <p id="moodMsg" class="muted" role="status"></p>
    </div>
    ${quoteCard()}
    ${ideaCard()}
    <div class="card"><h3>Last 14 days</h3>${chart()}${daysShown()}</div>
    ${weekCard()}${insights()}
    <div class="card"><h3>Recent check-ins</h3><div id="mlist">${recentMoods()}</div></div>`;
  wireLinks(); wireMics();
  const qn = view.querySelector('#nextQuote');
  if (qn) qn.addEventListener('click', () => {
    quoteOffset++;
    view.querySelector('#quoteText').textContent = QUOTES[quoteIndex()];
  });
  view.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => {
    mood = +b.dataset.v;
    view.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (mood <= 2) {
      const hs = (db.helps || []).slice(0, 5);
      $('#moodMsg').innerHTML = 'That sounds hard. ' +
        (hs.length ? 'Things that have helped you: <strong>' + hs.map(esc).join(', ') + '</strong>. ' : '') +
        'If it feels like too much, <a href="#help" data-tab="help">help is a tap away</a>.';
      wireLinks();
    }
  }));
  view.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => {
    const f = b.dataset.f;
    feelings.has(f) ? feelings.delete(f) : feelings.add(f);
    b.setAttribute('aria-pressed', feelings.has(f));
  }));
  $('#saveMood').addEventListener('click', () => {
    if (!mood) { $('#moodMsg').textContent = 'Pick how you feel first.'; return; }
    const note = $('#note').value.trim();
    db.moods.push({ id: uid(), ts: Date.now(), mood, feelings: [...feelings], note });
    if (CRISIS_RE.test(note)) care = true;
    thanks = mood;
    buzz('success');
    if (save()) viewToday();
  });
}
function recentMoods() {
  const items = db.moods.slice(-mLimit).reverse();
  if (!items.length) return '<p class="muted">No check-ins yet. Your first one takes ten seconds.</p>';
  return items.map(m => {
    const mo = MOODS[m.mood - 1];
    return `<div class="entry"><div class="meta">${fmt(m.ts)}</div>
      <div><span aria-hidden="true">${mo.e}</span> <strong>${mo.l}</strong>${m.feelings.length ? ' · ' + m.feelings.map(esc).join(', ') : ''}</div>
      ${m.note ? `<p>${esc(m.note)}</p>` : ''}
      <button class="danger" data-del-mood="${m.id}" style="min-height:36px;padding:4px 10px;font-size:.85rem">Delete</button></div>`;
  }).join('') + (db.moods.length > mLimit ? '<button data-more-moods>Show older check-ins</button>' : '');
}
function chart(n = 14) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(dayKey(d)); }
  const avg = days.map(k => {
    const xs = db.moods.filter(m => dayKey(new Date(m.ts)) === k).map(m => m.mood);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  });
  if (avg.every(v => v === null)) return '<p class="muted">Your mood chart will appear after your first check-in.</p>';
  const W = 300, H = 120, px = 14, py = 12;
  const x = i => px + i * (W - 2 * px) / (n - 1);
  const y = v => H - py - (v - 1) * (H - 2 * py) / 4;
  let path = '', dots = '', pen = false;
  avg.forEach((v, i) => {
    if (v === null) { pen = false; return; }
    path += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1) + ' ';
    pen = true;
    dots += `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4" fill="var(--accent)"/>`;
  });
  const total = db.moods.filter(m => days.includes(dayKey(new Date(m.ts))));
  const mean = total.length ? (total.reduce((a, m) => a + m.mood, 0) / total.length).toFixed(1) : '–';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mood over the last ${n} days, average ${mean} out of 5">
      <g stroke="var(--line)" stroke-width="1">${[1, 3, 5].map(v => `<line x1="${px}" x2="${W - px}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>
      <path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>${dots}</svg>
    <p class="muted">Average ${mean} out of 5 across ${total.length} check-in${total.length === 1 ? '' : 's'}. Ups and downs are normal.</p>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-del-mood]');
  if (b && confirm('Delete this check-in? This cannot be undone.')) {
    db.moods = db.moods.filter(m => m.id !== b.dataset.delMood);
    if (save()) viewToday();
  }
  const j = e.target.closest('[data-del-j]');
  if (j && confirm('Delete this journal entry? This cannot be undone.')) {
    db.journal = db.journal.filter(x => x.id !== j.dataset.delJ);
    if (save()) viewJournal();
  }
  const c = e.target.closest('[data-care]');
  if (c) {
    const a = c.dataset.care;
    care = false;
    go(a === 'dismiss' ? current : a === 'plan' ? 'plan' : 'help');
  }
  if (e.target.closest('[data-more-moods]')) { mLimit += 10; $('#mlist').innerHTML = recentMoods(); }
  if (e.target.closest('[data-tip]')) { db.tipDismissed = true; if (save()) go(current); }
  const ej = e.target.closest('[data-edit-j]');
  if (ej) { editingJ = ej.dataset.editJ; viewJournal(); }
  if (e.target.closest('[data-cancel-j]')) { editingJ = null; viewJournal(); }
  const sj = e.target.closest('[data-save-j]');
  if (sj) {
    const t = ($('#ej').value || '').trim();
    if (!t) { alert('An entry cannot be empty. Use Delete to remove it.'); return; }
    const j = db.journal.find(x => x.id === sj.dataset.saveJ);
    if (j) { j.text = t.slice(0, 10000); if (CRISIS_RE.test(t)) care = true; }
    editingJ = null;
    if (save()) viewJournal();
  }
});

/* ---------- Journal ---------- */
let jQuery = '', jLimit = 15, mLimit = 5;
function entryHtml(j) {
  return `<div class="entry"><div class="meta">${fmt(j.ts)}${j.prompt ? ' · ' + esc(j.prompt) : ''}</div>
    ${editingJ === j.id ? `<textarea id="ej" maxlength="10000" style="min-height:120px">${esc(j.text)}</textarea>
      <div class="row" style="margin-top:8px"><button class="primary" data-save-j="${j.id}">Save</button><button data-cancel-j>Cancel</button></div>`
    : `<p>${esc(j.text)}</p>
    <div class="row"><button data-edit-j="${j.id}" style="min-height:36px;padding:4px 10px;font-size:.85rem">Edit</button>
    <button class="danger" data-del-j="${j.id}" style="min-height:36px;padding:4px 10px;font-size:.85rem">Delete</button></div>`}</div>`;
}
function journalList() {
  if (!db.journal.length) return '<p class="muted">Nothing here yet.</p>';
  const q = jQuery.trim().toLowerCase();
  const all = db.journal.slice().reverse()
    .filter(j => !q || j.text.toLowerCase().includes(q) || (j.prompt || '').toLowerCase().includes(q));
  if (!all.length) return '<p class="muted">No entries match that search.</p>';
  const shown = all.slice(0, jLimit);
  return shown.map(entryHtml).join('') +
    (all.length > shown.length ? `<button id="jMore">Show older entries (${all.length - shown.length} more)</button>` : '');
}
function wireJournalList() {
  const refresh = () => { $('#jlist').innerHTML = journalList(); wireJournalList(); };
  const s = $('#jsearch');
  if (s && !s.dataset.wired) {
    s.dataset.wired = '1';
    s.addEventListener('input', e => { jQuery = e.target.value; jLimit = 15; refresh(); });
  }
  const m = $('#jMore');
  if (m) m.addEventListener('click', () => { jLimit += 15; refresh(); });
}
function viewJournal() {
  const prompt = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];
  view.innerHTML = `
    <h2>Journal</h2>
    ${careBanner()}
    <div class="card">
      <p class="muted" id="promptText">${esc(prompt)}</p>
      <label for="jtext" class="muted">Write freely. It stays on this device.</label>
      <p class="muted" style="margin:4px 0 8px">Tip: tap the microphone on your keyboard to speak instead of typing.</p>
      <textarea id="jtext" style="min-height:160px" maxlength="10000"></textarea>
      ${micButton('jtext')}
      <div class="row" style="margin-top:12px">
        <button class="primary" id="saveJ">Save entry</button>
        <button id="newPrompt">Another prompt</button>
      </div>
      <p id="jMsg" class="muted" role="status"></p>
    </div>
    <div class="card"><h3>Past entries</h3>
      ${db.journal.length > 5 ? `<label for="jsearch" class="muted">Search your entries</label>
        <input type="search" id="jsearch" placeholder="Search" autocomplete="off" value="${esc(jQuery)}" style="margin-bottom:8px">` : ''}
      <div id="jlist">${journalList()}</div>
    </div>`;
  wireMics();
  wireJournalList();
  $('#newPrompt').addEventListener('click', () => {
    $('#promptText').textContent = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];
  });
  $('#saveJ').addEventListener('click', () => {
    const text = $('#jtext').value.trim();
    if (!text) { $('#jMsg').textContent = 'Write something first.'; return; }
    db.journal.push({ id: uid(), ts: Date.now(), prompt: $('#promptText').textContent, text });
    if (CRISIS_RE.test(text)) care = true;
    if (save()) viewJournal();
  });
}

/* ---------- Coping tools ---------- */
function viewCope() {
  view.innerHTML = `
    <h2>Coping tools</h2>
    ${letOutCard()}${communityCard()}
    <div class="card">
      <h3>Guided breathing</h3>
      <label for="bPattern" class="muted">Pattern</label>
      <select id="bPattern">
        <option value="calm">Calming: in 4, hold 2, out 6</option>
        <option value="box">Box: in 4, hold 4, out 4, hold 4</option>
      </select>
      <p class="muted" id="bDesc">A longer out-breath helps the body settle. Stop any time, and breathe normally if you feel dizzy.</p>
      <div class="breath-wrap"><div class="breath" id="breath" aria-hidden="true"><span id="bLabel">Ready</span></div></div>
      <p id="bLive" class="muted" role="status" style="text-align:center"></p>
      <div class="row" style="justify-content:center"><button class="primary" id="bToggle">Start</button></div>
    </div>
    ${exercisesCard()}
    <div class="card">
      <h3>5-4-3-2-1 grounding</h3>
      <p class="muted">Look around and name, slowly:</p>
      <div class="step">👀 <strong>5</strong> things you can see</div>
      <div class="step">✋ <strong>4</strong> things you can touch</div>
      <div class="step">👂 <strong>3</strong> things you can hear</div>
      <div class="step">👃 <strong>2</strong> things you can smell</div>
      <div class="step">👅 <strong>1</strong> thing you can taste</div>
    </div>
    <div class="card">
      <h3>Reframe a thought</h3>
      <p class="muted">Three questions to ask yourself:</p>
      <ol><li>What is the thought, exactly?</li>
      <li>What evidence supports it, and what doesn't?</li>
      <li>What would I tell a friend who had this thought?</li></ol>
      <p class="muted">Try writing your answers in the <a href="#journal" data-tab="journal">journal</a>.</p>
    </div>
    ${helpsCard()}`;
  wireLinks();
  const addHelp = t => {
    t = t.trim().slice(0, 100);
    if (!t) return;
    db.helps = db.helps || [];
    if (db.helps.length >= 20 || db.helps.includes(t)) return;
    db.helps.push(t);
    if (save()) viewCope();
  };
  $('#hAddBtn').addEventListener('click', () => addHelp($('#hAdd').value));
  view.querySelectorAll('[data-idea]').forEach(b => b.addEventListener('click', () => addHelp(b.dataset.idea)));
  view.querySelectorAll('[data-rm-help]').forEach(b => b.addEventListener('click', () => {
    db.helps.splice(+b.dataset.rmHelp, 1);
    if (!db.helps.length) delete db.helps;
    if (save()) viewCope();
  }));
  view.querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => viewExercise(b.dataset.ex)));
  let timer = null, running = false;
  const el = $('#breath'), label = $('#bLabel'), live = $('#bLive'), btn = $('#bToggle');
  const PATTERNS = {
    calm: [['in', 'Breathe in', 4000], ['hold', 'Hold', 2000], ['out', 'Breathe out', 6000]],
    box: [['in', 'Breathe in', 4000], ['hold', 'Hold', 4000], ['out', 'Breathe out', 4000], ['rest', 'Hold', 4000]],
  };
  let steps = PATTERNS.calm;
  function stop() {
    running = false; clearTimeout(timer);
    el.className = 'breath'; label.textContent = 'Ready'; live.textContent = ''; btn.textContent = 'Start';
  }
  function run(i) {
    if (!running) return;
    const [cls, text, ms] = steps[i % steps.length];
    el.className = 'breath ' + cls; label.textContent = text; live.textContent = text;
    buzz('light');
    timer = setTimeout(() => run(i + 1), ms);
  }
  btn.addEventListener('click', () => {
    if (running) { stop(); return; }
    running = true; btn.textContent = 'Stop'; run(0);
  });
  $('#bPattern').addEventListener('change', e => { stop(); steps = PATTERNS[e.target.value] || PATTERNS.calm; });
  view.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.mode) ventMode = b.dataset.mode;
    go(b.dataset.go);
  }));
  cleanup = stop;
}

/* ---------- "You got through it": your own history, honestly ---------- */
function gotThrough() {
  const byDay = {};
  db.moods.forEach(m => { (byDay[dayKey(new Date(m.ts))] = byDay[dayKey(new Date(m.ts))] || []).push(m.mood); });
  const days = Object.keys(byDay).sort();
  const avg = k => byDay[k].reduce((a, b) => a + b, 0) / byDay[k].length;
  const today = dayKey();
  let low = 0, better = 0;
  days.forEach(k => {
    if (k === today || avg(k) > 2) return;
    low++;
    const t0 = new Date(k + 'T12:00:00').getTime();
    const later = days.some(k2 => { const t = new Date(k2 + 'T12:00:00').getTime(); return t > t0 && t - t0 <= 3 * 864e5 && avg(k2) >= 3; });
    if (later) better++;
  });
  return low ? { low, better } : null;
}
function gotThroughCard() {
  const g = gotThrough();
  const hs = (db.helps || []).slice(0, 3);
  if (!g) return `<div class="card soft"><h3>This will pass</h3><p>Hard moments pass, even when it does not feel that way. You only have to get through the next few minutes.</p></div>`;
  return `<div class="card soft"><h3>You have been here before</h3>
    <p>You have logged <strong>${g.low}</strong> hard ${g.low === 1 ? 'day' : 'days'} before, and you are still here.${g.better ? ` After <strong>${g.better}</strong> of them, a better day came within a few days.` : ''}</p>
    ${hs.length ? `<p class="muted">Things you said help: ${hs.map(esc).join(', ')}.</p>` : ''}</div>`;
}

function lowToday() {
  const t = dayKey();
  const ms = db.moods.filter(m => dayKey(new Date(m.ts)) === t);
  return ms.length > 0 && ms[ms.length - 1].mood <= 2;
}
/* ---------- Hard day mode: three calm steps, nothing else ---------- */
let hardPick = 0;
function viewHard() {
  const R = REGIONS[region()];
  const em = R ? R.emergency : 'your local emergency number';
  const pool = (db.helps && db.helps.length) ? db.helps : HELP_IDEAS;
  const c = db.contact;
  const num = c ? esc(c.phone.replace(/[^\d+]/g, '')) : '';
  view.innerHTML = `
    <h2>One step at a time</h2>
    <p class="muted">You do not have to do anything else right now. Just these three small things, in any order.</p>
    <div class="banner">If you might act on thoughts of harming yourself, or someone is in danger, call <strong>${esc(em)}</strong> now, or <a href="#help" data-tab="help">open crisis lines</a>.</div>
    <div class="card"><h3>1. Breathe</h3>
      <div class="breath-wrap"><div class="breath" id="hBreath" aria-hidden="true"><span id="hLabel">Ready</span></div></div>
      <p id="hLive" class="muted" role="status" aria-live="polite"></p>
      <div class="row"><button class="primary" id="hStart">Start</button></div></div>
    <div class="card"><h3>2. One small thing</h3>
      <p id="hIdea" style="font-size:1.15rem">${esc(pool[hardPick % pool.length])}</p>
      <div class="row"><button id="hNext">Another idea</button></div></div>
    <div class="card"><h3>3. You are not alone</h3>
      ${c ? `<p>Reach out to <strong>${esc(c.name)}</strong>. A short message is enough.</p>
        <div class="row"><a class="btn primary" href="tel:${num}">Call</a><a class="btn" href="sms:${num}">Text</a></div>`
        : `<p>Talking to someone can ease the weight. You can add a person you trust, or find people to talk to.</p>
        <div class="row"><a class="btn primary" href="#help" data-tab="help">See ways to get support</a></div>`}</div>
    ${gotThroughCard()}
    <div class="row" style="margin-top:14px"><button id="hDone">I am ready to go back</button></div>`;
  wireLinks();
  let running = false, timer = 0;
  const el = $('#hBreath'), label = $('#hLabel'), live = $('#hLive'), btn = $('#hStart');
  const steps = [['in', 'Breathe in', 4000], ['hold', 'Hold', 2000], ['out', 'Breathe out', 6000]];
  const stop = () => { running = false; clearTimeout(timer); el.className = 'breath'; label.textContent = 'Ready'; live.textContent = ''; btn.textContent = 'Start'; };
  const run = i => {
    if (!running) return;
    const [cls, text, ms] = steps[i % steps.length];
    el.className = 'breath ' + cls; label.textContent = text; live.textContent = text; buzz('light');
    timer = setTimeout(() => run(i + 1), ms);
  };
  btn.addEventListener('click', () => { if (running) { stop(); return; } running = true; btn.textContent = 'Stop'; run(0); });
  $('#hNext').addEventListener('click', () => { hardPick = (hardPick + 1) % pool.length; $('#hIdea').textContent = pool[hardPick]; });
  $('#hDone').addEventListener('click', () => go('today'));
  cleanup = stop;
}

/* ---------- Help ---------- */
function lineCard(l) {
  return `<div class="card"><div class="resource"><div><h3>${esc(l.t)}</h3><p class="muted">${esc(l.n)}</p></div>
    <div class="row">${l.b.map(([lab, href, p]) => `<a class="btn${p ? ' primary' : ''}" href="${href}">${esc(lab)}</a>`).join('')}</div></div></div>`;
}
function planSummary() {
  if (!hasPlan()) {
    return `<div class="card"><h3>My safety plan</h3>
      <p class="muted">A short list you write while you're feeling calmer, for the harder moments: your warning signs, what helps, and who to reach out to. It stays on this device.</p>
      <a class="btn primary" href="#plan" data-tab="plan">Create my safety plan</a></div>`;
  }
  return `<div class="card"><h3>My safety plan</h3>
    ${PLAN_FIELDS.filter(f => db.plan[f.k]).map(f =>
      `<div class="entry"><div class="meta">${esc(f.l)}</div><p>${esc(db.plan[f.k])}</p></div>`).join('')}
    <a class="btn" href="#plan" data-tab="plan">Edit my plan</a></div>`;
}
/* Directory links only. Nothing is sent from the app: no location, no data. */
const FINDERS = {
  US: [['Psychology Today: find a therapist', 'https://www.psychologytoday.com/us/therapists'],
       ['Open Path: lower-cost therapy', 'https://openpathcollective.org'],
       ['FindTreatment.gov (SAMHSA)', 'https://findtreatment.gov']],
  CA: [['Psychology Today: find a therapist', 'https://www.psychologytoday.com/ca/therapists'],
       ['Open Path: lower-cost therapy', 'https://openpathcollective.org']],
  GB: [['NHS talking therapies (self-refer)', 'https://www.nhs.uk/service-search/mental-health/find-an-nhs-talking-therapies-service/'],
       ['BACP: find a therapist', 'https://www.bacp.co.uk/search/Therapists']],
  NZ: [['Healthpoint: mental health services', 'https://www.healthpoint.co.nz']],
};
function therapistCard(rg) {
  const links = FINDERS[rg] || [];
  return `<h2 style="margin-top:1.2em">Find a therapist or counselor</h2>
    <div class="card">
      <p class="muted">Long-term support from a professional can make a real difference. These are outside directories. Struggle does not use your location or send them anything.</p>
      ${links.map(([t, u]) => `<p><a class="btn" href="${u}" target="_blank" rel="noopener noreferrer">${esc(t)}</a></p>`).join('')}
      ${links.length ? '' : '<p>Ask your doctor, local health service or community mental health center for a referral, or search for a licensed counselor or psychologist in your area.</p>'}
      <details><summary>Tips for choosing and paying</summary>
        <ul>
          <li>Check that they are licensed or registered where you live.</li>
          <li>It is fine to try a first session and switch if it does not feel right.</li>
          <li>Ask about sliding-scale fees, insurance, and workplace or school counseling programs.</li>
          <li>Questions to ask: How do you work? What happens in a first session? What does it cost?</li>
          <li>Your "Summary for my therapist" in More can help you explain how you have been.</li>
        </ul></details>
    </div>`;
}
function viewHelp() {
  const rg = region();
  const R = REGIONS[rg];
  const em = R ? R.emergency : 'your local emergency number';
  view.innerHTML = `
    <h2>Get help now</h2>
    <div class="banner"><strong>If you might act on thoughts of harming yourself, or someone is in immediate danger, call ${esc(em)} (emergency services) now.</strong></div>
    <label for="region" class="muted">Where are you?</label>
    <select id="region">
      ${Object.keys(REGIONS).map(k => `<option value="${k}"${rg === k ? ' selected' : ''}>${esc(REGIONS[k].name)}</option>`).join('')}
      <option value="OTHER"${rg === 'OTHER' ? ' selected' : ''}>Somewhere else</option>
    </select>
    <div style="height:12px"></div>
    ${R ? R.lines.map(lineCard).join('') : ''}
    <div class="card"><h3>${R ? 'More countries and options' : 'Find a helpline near you'}</h3>
      <p>Find a free, confidential helpline in almost any country at <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">findahelpline.com</a>.</p></div>
    ${planSummary()}
    <h2 style="margin-top:1.2em">Talk with real people</h2>
    <p class="muted">These are run by trained staff and volunteers, not by Struggle. They are for support, not emergencies. In a crisis, use the options above.</p>
    ${rg === 'US' ? `
    <div class="card"><div class="resource"><div><h3>NAMI HelpLine</h3>
      <p class="muted">Peer-run information and support. Call 1-800-950-6264, weekdays. Or text HELPLINE to 62640.</p></div>
      <div class="row"><a class="btn" href="tel:18009506264">Call</a><a class="btn" href="sms:62640?&body=HELPLINE">Text</a></div></div></div>
    <div class="card"><div class="resource"><div><h3>Warmlines</h3>
      <p class="muted">Free peer-support phone lines for when you need to talk but are not in crisis.</p></div>
      <a class="btn" href="https://warmline.org" target="_blank" rel="noopener noreferrer">Find a warmline</a></div></div>
    <div class="card"><div class="resource"><div><h3>Finding support groups</h3>
      <p class="muted">Mental Health America's guide to finding help, including how to find support groups.</p></div>
      <a class="btn" href="https://mhanational.org/find-support-groups" target="_blank" rel="noopener noreferrer">Open guide</a></div></div>` : ''}
    <div class="card"><div class="resource"><div><h3>7 Cups</h3>
      <p class="muted">Free chat with trained volunteer listeners. Not for crises.</p></div>
      <a class="btn" href="https://www.7cups.com" target="_blank" rel="noopener noreferrer">Open 7 Cups</a></div></div>
    ${therapistCard(rg)}
    <div class="card"><h3>Your own contact</h3>
      <p class="muted">Add a person you trust. It stays on this device.</p>
      ${db.contact ? `<p><strong>${esc(db.contact.name)}</strong></p><div class="row">
        <a class="btn primary" href="tel:${esc(db.contact.phone.replace(/[^\d+]/g, ''))}">Call</a>
        <a class="btn" href="sms:${esc(db.contact.phone.replace(/[^\d+]/g, ''))}">Text</a>
        <button id="rmContact" class="danger">Remove</button></div>`
      : `<label class="muted" for="cName">Name</label><input type="text" id="cName" maxlength="60">
         <label class="muted" for="cPhone">Phone</label><input type="text" id="cPhone" inputmode="tel" maxlength="30">
         <div class="row" style="margin-top:12px"><button class="primary" id="addContact">Save contact</button></div>
         <p id="cMsg" class="muted" role="status"></p>`}
    </div>
    <p class="muted">Struggle is a self-help tool. It is not therapy, a diagnosis, or emergency care.</p>`;
  wireLinks();
  $('#region').addEventListener('change', e => { db.region = e.target.value; if (save()) viewHelp(); });
  const add = $('#addContact');
  if (add) add.addEventListener('click', () => {
    const name = $('#cName').value.trim(), phone = $('#cPhone').value.trim();
    if (!name || !/^[+\d][\d\s().-]{2,29}$/.test(phone)) { $('#cMsg').textContent = 'Enter a name and a valid phone number.'; return; }
    db.contact = { name, phone };
    if (save()) viewHelp();
  });
  const rm = $('#rmContact');
  if (rm) rm.addEventListener('click', () => { delete db.contact; if (save()) viewHelp(); });
}

/* ---------- Safety plan ---------- */
function viewPlan() {
  const p = db.plan || {};
  view.innerHTML = `
    <h2>My safety plan</h2>
    <p class="muted">Fill this in when you're feeling steadier, so it's ready on harder days. Write only what you want to. Everything stays on this device. It is a personal tool, not a substitute for professional care, and it helps to share it with someone you trust.</p>
    <div class="card">
      ${PLAN_FIELDS.map(f => `
        <label for="pl-${f.k}"><strong>${esc(f.l)}</strong></label>
        <p class="muted" style="margin:0 0 4px">${esc(f.h)}</p>
        <textarea id="pl-${f.k}" maxlength="1500" style="margin-bottom:14px">${esc(p[f.k] || '')}</textarea>`).join('')}
      <div class="row">
        <button class="primary" id="savePlan">Save plan</button>
        <button id="cancelPlan">Cancel</button>
      </div>
    </div>`;
  $('#savePlan').addEventListener('click', () => {
    const plan = {};
    PLAN_FIELDS.forEach(f => { const v = $('#pl-' + f.k).value.trim(); if (v) plan[f.k] = v; });
    if (Object.keys(plan).length) db.plan = plan; else delete db.plan;
    if (save()) go('help');
  });
  $('#cancelPlan').addEventListener('click', () => go('help'));
}

/* ---------- More: privacy, export, delete ---------- */
function viewMore() {
  view.innerHTML = `
    <h2>Your data</h2>
    <div class="card"><h3>Privacy</h3>
      <p>Everything you enter is stored only in this browser on this device. There are no accounts, no tracking and no uploads.</p>
      <p><a href="privacy.html">Read the full privacy policy</a></p>
      <p class="muted">Because of that, clearing your browser data erases it, and it does not sync between devices. Anyone who can unlock this device can open the app, so lock your phone.</p></div>
    <div class="card"><h3>Back up</h3>
      <p class="muted">Download a copy to keep or share with a therapist. The file is not encrypted.</p>
      <div class="row"><button id="exp">Download backup</button>
      <button id="imp">Restore from backup</button></div>
      <input type="file" id="file" accept="application/json" class="hidden"></div>
    ${moreCards()}
    <div class="card"><h3>Delete everything</h3>
      <p class="muted">Permanently removes all check-ins, journal entries, your safety plan and your contact from this device.</p>
      <button class="danger" id="wipe">Delete all my data</button></div>`;
  wireMore();
  $('#exp').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'struggle-backup-' + dayKey() + '.json';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    db.lastBackup = Date.now(); save();
  });
  $('#imp').addEventListener('click', () => $('#file').click());
  $('#file').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!d || !Array.isArray(d.moods) || !Array.isArray(d.journal)) throw new Error('bad');
        const c = clean(d);
        const skipped = d.moods.length + d.journal.length - c.moods.length - c.journal.length;
        if (!confirm('Replace the data on this device with this backup (' + c.moods.length + ' check-ins, ' +
            c.journal.length + ' journal entries)?' + (skipped ? ' ' + skipped + ' damaged entries will be skipped.' : ''))) return;
        db = c; db.seenWelcome = true;
        if (save()) go('today');
      } catch (err) { alert('That file is not a valid Struggle backup.'); }
    };
    r.readAsText(f);
  });
  $('#wipe').addEventListener('click', () => {
    if (confirm('Permanently delete ALL your data on this device? This cannot be undone.')) {
      wipeAll();
    }
  });
}

/* ---------- What helps me ---------- */
const HELP_IDEAS = ['Go for a walk', 'Text a friend', 'Take a warm shower', 'Listen to music',
  'Splash cold water on my face', 'Step outside for fresh air', 'Spend time with an animal', 'Drink some water'];
function helpsCard() {
  const hs = db.helps || [];
  const ideas = HELP_IDEAS.filter(i => !hs.includes(i)).slice(0, 5);
  return `<div class="card"><h3>What helps me</h3>
    <p class="muted">Things that have helped before. You'll see them after a hard check-in.</p>
    ${hs.length ? `<ul class="plain">${hs.map((h, i) => `<li>${esc(h)}
      <button class="danger" data-rm-help="${i}" aria-label="Remove ${esc(h)}" style="min-height:32px;padding:2px 8px;font-size:.8rem">Remove</button></li>`).join('')}</ul>`
      : '<p class="muted">Nothing here yet. Tap an idea or add your own.</p>'}
    ${ideas.length ? `<div class="tags" role="group" aria-label="Ideas">${ideas.map(i => `<button data-idea="${esc(i)}">+ ${esc(i)}</button>`).join('')}</div>` : ''}
    <label for="hAdd" class="muted">Add your own</label>
    <input type="text" id="hAdd" maxlength="100">
    <div class="row" style="margin-top:10px"><button class="primary" id="hAddBtn">Add</button></div></div>`;
}

/* ---------- Guided exercises ---------- */
const EXERCISES = [
  { id: 'body', t: 'Body scan', d: 'About 3 minutes. Notice each part of your body without trying to change it.', s: [
    'Find a position that feels okay, sitting or lying down. Let your eyes soften or close.',
    'Take one slow breath. Bring your attention to your feet. Notice anything there: warmth, pressure, tingling, or nothing at all.',
    'Move your attention up to your legs. Just notice. There is nothing you need to fix.',
    'Notice your belly and chest. Feel them move with your breath.',
    'Notice your hands, arms and shoulders. If they are tight, let them drop a little on the next breath out.',
    'Notice your face and jaw. Soften your forehead and unclench your teeth.',
    'Take one more slow breath. When you are ready, look around the room and come back.'] },
  { id: 'wave', t: 'Ride the wave', d: 'For a strong urge or feeling. Feelings rise, peak and fall.', s: [
    'Pause. You do not have to act on this urge right now.',
    'Name it. For example: "I feel the urge to…" or "I feel anxious."',
    'Notice where you feel it in your body. Chest, stomach, hands, throat?',
    'Breathe out slowly, a little longer than you breathe in.',
    'Imagine the feeling as a wave. It rises, it peaks, and it passes. You are the one watching it.',
    'Stay with it for a few more breaths. Has it changed at all, even a little?',
    'Choose one small, kind next step: some water, a short walk, a message to someone. If the urge is to hurt yourself, please open the Help tab now.'] },
  { id: 'kind', t: 'Be kind to yourself', d: 'A short self-compassion pause.', s: [
    'Say to yourself: "This is a hard moment."',
    'Say: "Struggling is part of being human. I am not the only one who feels this way."',
    'If it feels okay, place a hand on your chest or hold your own arm. Notice the warmth.',
    'Ask yourself: "What do I need right now?" It might be rest, food, company or space.',
    'Say: "May I be gentle with myself." Take one slow breath.'] },
  { id: 'sleep', t: 'Wind down for sleep', d: 'A few minutes to help your mind slow down.', s: [
    'Put your phone out of reach if you can, or turn the screen low.',
    'If your mind is racing, write down what is on it, or tell yourself: "I can deal with this tomorrow."',
    'Tense your shoulders and hold for 5 seconds, then let them go.',
    'Do the same with your hands, then your legs. Notice the heaviness after you let go.',
    'Breathe in for 4 and out for 6. Do this a few times.',
    'Let the bed hold your weight. You do not need to try to sleep. Resting is enough.'] },
  { id: 'good', t: 'Three small good things', d: 'A gentle way to notice what is okay, even on a hard day.', s: [
    'Take a slow breath. You are not looking for big things. Small is fine.',
    'Think of one thing from today that was okay. A warm drink, a kind word, a moment of quiet, or simply getting through.',
    'Think of a second one. If nothing comes, think of something that did not go wrong.',
    'Think of a third. It can be as small as a comfortable chair or the sound of rain.',
    'Pick the one that felt best. Hold it in mind for a moment, and notice how your body feels.',
    'Consider writing it in your journal so you can find it on harder days.'] },
  { id: 'name', t: 'Name it to tame it', d: 'Putting a word to a feeling can soften it.', s: [
    'Pause and take one slow breath.',
    'Ask yourself: what am I feeling right now? Try to find the most exact word. Anxious, hurt, embarrassed, disappointed, overwhelmed?',
    'Say it quietly to yourself: "I am feeling ___." You do not have to fix it, only name it.',
    'Notice where it sits in your body, and how strong it is from 1 to 10.',
    'Remind yourself: "Feelings come and go. This one is allowed to be here."',
    'Take one more slow breath. Is it any different, even slightly?'] },
  { id: 'park', t: 'Park your worries', d: 'Give a worry a place to wait so you can set it down.', s: [
    'Write the worry in one sentence, on paper or in your journal.',
    'Ask: is there something I can do about this in the next hour? If yes, pick one small step.',
    'If there is nothing to do now, choose a time later to think about it, such as 6 pm tomorrow, and write that down.',
    'Tell yourself: "I have given this a place. I can come back to it then."',
    'Now turn your attention to something in front of you. Describe it to yourself in detail.'] },
  { id: 'shake', t: 'Shake it out', d: 'One minute of movement to release tension. Skip anything that hurts.', s: [
    'Stand up if you can. Let your arms hang loose.',
    'Shake your hands and arms for about 15 seconds, as if shaking off water.',
    'Shake out one leg, then the other. Let your shoulders bounce.',
    'Roll your shoulders back three times, then forward three times.',
    'Stand still. Feel your feet on the floor and take a slow breath. Notice how your body feels now.'] },
  { id: 'senses', t: 'Soothe your senses', d: 'Comfort yourself through one sense.', s: [
    'Choose one sense to comfort: sight, sound, touch, smell or taste.',
    'Sight: a photo, a plant or the sky. Sound: a calming song or rain. Touch: something soft or warm. Smell: a favourite scent or tea. Taste: a slow sip of something warm.',
    'Give it your full attention for one minute. Notice details you usually miss.',
    'If your mind drifts, gently bring it back. That is normal.',
    'Notice whether anything has softened, even a tiny bit.'] },
  { id: 'minute', t: 'One mindful minute', d: 'A short pause with your breath.', s: [
    'Sit comfortably and let your hands rest. Close your eyes or look softly at one spot.',
    'Notice your breath without changing it. Where do you feel it most: nose, chest or belly?',
    'Your mind will wander. When you notice, quietly say "thinking" and come back to the breath.',
    'Keep going for about a minute. There is no way to do this wrong.',
    'Open your eyes slowly and notice the room around you.'] },
];
function exercisesCard() {
  return `<div class="card exlist"><h3>Guided exercises</h3>
    ${EXERCISES.map(x => `<div class="resource"><div><strong>${esc(x.t)}</strong>
      <div class="muted">${esc(x.d)}</div></div><button data-ex="${x.id}">Start</button></div>`).join('')}</div>`;
}
function viewExercise(id, i = 0) {
  const x = EXERCISES.find(e => e.id === id);
  if (!x) { go('cope'); return; }
  const last = i >= x.s.length;
  view.innerHTML = `
    <h2>${esc(x.t)}</h2>
    <div class="card">
      ${last ? `<p style="font-size:1.15rem">Well done for taking this time for yourself.</p>
        <p class="muted">If things still feel heavy, that is okay. The Help tab is always there.</p>`
      : `<p class="muted" role="status">Step ${i + 1} of ${x.s.length}</p>
        <p style="font-size:1.2rem;line-height:1.6" id="exStep">${esc(x.s[i])}</p>`}
      <div class="row" style="margin-top:14px">
        ${i > 0 && !last ? '<button id="exBack">Back</button>' : ''}
        ${last ? '<button class="primary" id="exDone">Done</button>' : `<button class="primary" id="exNext">${i === x.s.length - 1 ? 'Finish' : 'Next'}</button>`}
        ${last ? '' : '<button id="exQuit">Stop</button>'}
      </div>
    </div>`;
  const q = s => $(s);
  if (q('#exBack')) q('#exBack').addEventListener('click', () => viewExercise(id, i - 1));
  if (q('#exNext')) q('#exNext').addEventListener('click', () => viewExercise(id, i + 1));
  if (q('#exDone')) q('#exDone').addEventListener('click', () => go('cope'));
  if (q('#exQuit')) q('#exQuit').addEventListener('click', () => go('cope'));
  const step = $('#exStep') || $('h2');
  if (step) { step.setAttribute('tabindex', '-1'); step.focus({ preventScroll: true }); }
}

/* ---------- Gentle pattern insights ---------- */
function insights() {
  if (db.moods.length < 7) return '';
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  const overall = avg(db.moods.map(m => m.mood));
  const byF = {};
  db.moods.forEach(m => m.feelings.forEach(f => { (byF[f] = byF[f] || []).push(m.mood); }));
  const feel = Object.entries(byF).filter(([, a]) => a.length >= 3)
    .map(([f, a]) => [f, avg(a), a.length]).sort((x, y) => x[1] - y[1]);
  const buckets = [['Mornings', 5, 11], ['Afternoons', 12, 16], ['Evenings', 17, 21], ['Late nights', 22, 4]];
  const inB = (h, lo, hi) => (lo <= hi ? h >= lo && h <= hi : h >= lo || h <= hi);
  const times = buckets.map(([n, lo, hi]) => {
    const a = db.moods.filter(m => inB(new Date(m.ts).getHours(), lo, hi)).map(m => m.mood);
    return a.length >= 3 ? [n, avg(a), a.length] : null;
  }).filter(Boolean);
  if (!feel.length && times.length < 2) return '';
  const row = ([n, v, c]) => `<li>${esc(n)}: <strong>${v.toFixed(1)}</strong> <span class="muted">(${c} check-ins)</span></li>`;
  return `<div class="card"><h3>Patterns in your check-ins</h3>
    <p class="muted">Your average mood is ${overall.toFixed(1)} out of 5. These are hints from your own entries, not diagnoses, and they can change.</p>
    ${feel.length ? `<p><strong>Average mood when you mention a feeling</strong></p><ul class="plain">${feel.map(row).join('')}</ul>` : ''}
    ${times.length >= 2 ? `<p><strong>By time of day</strong></p><ul class="plain">${times.map(row).join('')}</ul>` : ''}
  </div>`;
}

/* ---------- Voice input (opt-in speech to text) ----------
   Uses the browser's speech service. On iPhone and Android this may send audio to Apple or Google,
   so it only runs after the person agrees, and only while they hold it on. */
const getSR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recBtn = null;
function micButton(targetId) {
  if (!getSR()) return '';
  return `<div class="row" style="margin-top:8px;align-items:center">
    <button type="button" class="mic" data-mic="${targetId}" aria-pressed="false">🎙 Speak</button>
    <span class="mic-msg muted" role="status"></span></div>`;
}
function micMsg(btn, text) {
  const m = btn.parentElement && btn.parentElement.querySelector('.mic-msg');
  if (m) m.textContent = text;
}
function stopMic() {
  if (rec) { try { rec.stop(); } catch (e) { /* already stopped */ } }
}
function toggleMic(btn) {
  const SR = getSR();
  const ta = document.getElementById(btn.dataset.mic);
  if (!SR || !ta) return;
  if (rec && recBtn === btn) { stopMic(); return; }
  stopMic();
  if (!db.voiceConsent) {
    if (!confirm('Speech to text uses your phone\'s speech service (Apple or Google). It may send your voice to their servers to turn it into text. Struggle never receives it.\n\nUse voice input?')) return;
    db.voiceConsent = true; save();
  }
  const r = new SR();
  r.lang = navigator.language || 'en-US';
  r.interimResults = true;
  r.continuous = true;
  const base = ta.value, sep = base && !/\s$/.test(base) ? ' ' : '';
  const limit = ta.maxLength > 0 ? ta.maxLength : 10000;
  let finals = '';
  r.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finals += t; else interim += t;
    }
    ta.value = (base + sep + finals + interim).slice(0, limit);
  };
  r.onerror = e => {
    micMsg(btn, (e.error === 'not-allowed' || e.error === 'service-not-allowed')
      ? 'Voice input is blocked. Allow the microphone in your settings, or use the microphone on your keyboard.'
      : 'Voice input stopped. You can use the microphone on your keyboard instead.');
  };
  r.onend = () => {
    btn.setAttribute('aria-pressed', 'false'); btn.textContent = '🎙 Speak';
    if (rec === r) { rec = null; recBtn = null; }
  };
  rec = r; recBtn = btn;
  btn.setAttribute('aria-pressed', 'true'); btn.textContent = '⏹ Stop';
  micMsg(btn, 'Listening… tap Stop when you are done.');
  try { r.start(); } catch (err) { r.onend(); micMsg(btn, 'Could not start voice input.'); }
}
function wireMics() {
  view.querySelectorAll('[data-mic]').forEach(b => b.addEventListener('click', () => toggleMic(b)));
}

/* ---------- Places to let it out ---------- */
function letOutCard() {
  return `<div class="card"><h3>Let it out</h3>
    <p class="muted">Private places to get things off your chest. Nothing is saved unless you choose.</p>
    <div class="row"><button class="primary" data-go="vent" data-mode="vent">Vent and release</button>
    <button data-go="vent" data-mode="letter">Unsent letter</button>
    <button data-go="talk">Talk it through</button></div></div>`;
}
/* ---------- Community (peer chat) ---------- */
const CHAT_ROOMS = [
  ['anxious', 'Anxious and worried'], ['low', 'Low and heavy'], ['lonely', 'Lonely'],
  ['latenight', 'Late night'], ['wins', 'Small wins']];
const CHAT_RULES = [
  'Be kind. No bullying, shaming or judging.',
  'This is peer support, not therapy or emergency help. Nobody here is a professional.',
  'Never share your real name, phone, email, address or links. Messages that contain them are not sent.',
  'No advice about medication, and no details about harming yourself or others.',
  'If you are in danger, use Get help now, not this chat.',
  'Moderators may remove messages and people. You can block or report anyone.'];
const ADJ = ['Gentle', 'Quiet', 'Brave', 'Steady', 'Kind', 'Calm', 'Warm', 'Bright', 'Patient', 'Soft'];
const NOUN = ['Heron', 'Willow', 'Otter', 'River', 'Lantern', 'Sparrow', 'Maple', 'Harbor', 'Fern', 'Comet'];
function chatOn() { return /^https:\/\//.test(CHAT_URL); }
function chatState() {
  if (!db.chat) db.chat = {};
  const c = db.chat;
  if (!c.id) c.id = uid().replace(/[^a-z0-9]/g, '').padEnd(8, '0');
  if (!c.handle) c.handle = ADJ[Math.floor(Math.random() * ADJ.length)] + NOUN[Math.floor(Math.random() * NOUN.length)] + (10 + Math.floor(Math.random() * 90));
  if (!c.blocked) c.blocked = [];
  return c;
}
/* Blocks anything that could identify or contact someone, or pull people off-platform. */
function chatUnsafe(t) {
  return /https?:|www\.|\.(com|net|org|io|me|co|gg)\b|@\w|\b\d[\d\s().-]{6,}\d\b|\b(snap|insta|kik|telegram|discord|whatsapp)\w*\b/i.test(t);
}
function communityCard() {
  if (!chatOn()) return '';
  return `<div class="card soft"><h3>Community</h3>
    <p class="muted">Anonymous peer chat with other people who are struggling. Moderated. Not for emergencies.</p>
    <div class="row"><button class="primary" data-go="community">Join the community</button></div></div>`;
}
function viewCommunity() {
  if (!chatOn()) { go('cope'); return; }
  const c = chatState();
  if (!c.agreed) { communityGate(c); return; }
  communityRooms(c);
}
function communityGate(c) {
  view.innerHTML = `<h2>Community</h2>
    <div class="card"><p>Before you join, please read the house rules.</p>
      <ul>${CHAT_RULES.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
      <p class="muted">Messages you post are sent to the chat service and visible to others in the room. Nothing else from the app is shared. See the <a href="privacy.html">privacy policy</a>.</p>
      <p><label><input type="checkbox" id="cAge"> I am 18 or older</label></p>
      <p><label><input type="checkbox" id="cRules"> I agree to the house rules</label></p>
      <div class="row"><button class="primary" id="cJoin" disabled>Join</button><button data-tab="cope">Not now</button></div></div>`;
  wireLinks();
  const upd = () => { $('#cJoin').disabled = !($('#cAge').checked && $('#cRules').checked); };
  $('#cAge').addEventListener('change', upd); $('#cRules').addEventListener('change', upd);
  view.querySelector('[data-tab="cope"]').addEventListener('click', () => go('cope'));
  $('#cJoin').addEventListener('click', () => { c.agreed = true; save(); go('community'); });
}
function communityRooms(c) {
  view.innerHTML = `<h2>Community</h2>
    <p class="muted">You appear as <strong>${esc(c.handle)}</strong>. It is random and not linked to you.</p>
    <div class="card">${CHAT_ROOMS.map(([k, n]) => `<p><button data-room="${k}" class="primary" style="width:100%">${esc(n)}</button></p>`).join('')}</div>
    <div class="card"><details><summary>House rules</summary><ul>${CHAT_RULES.map(r => `<li>${esc(r)}</li>`).join('')}</ul></details>
      <p><a class="btn" href="#help" data-tab="help">Get help now</a></p>
      ${c.blocked.length ? `<p><button id="cUnblock">Unblock ${c.blocked.length} ${c.blocked.length === 1 ? 'person' : 'people'}</button></p>` : ''}
      <p><button id="cLeave" class="danger">Leave the community</button></p></div>`;
  wireLinks();
  view.querySelectorAll('[data-room]').forEach(b => b.addEventListener('click', () => communityRoom(c, b.dataset.room)));
  const ub = $('#cUnblock'); if (ub) ub.addEventListener('click', () => { c.blocked = []; save(); communityRooms(c); });
  $('#cLeave').addEventListener('click', () => {
    if (!confirm('Leave the community? Your random name and block list are removed from this device. Messages you already posted stay with the chat service until moderators remove them.')) return;
    delete db.chat; save(); go('cope');
  });
}
function communityRoom(c, room) {
  const name = (CHAT_ROOMS.find(r => r[0] === room) || [0, room])[1];
  view.innerHTML = `<h2>${esc(name)}</h2>
    <p><button id="cBack">Back to rooms</button></p>
    <div id="cWarn"></div>
    <div id="cLog" class="chatlog" role="log" aria-live="polite" aria-label="Messages"></div>
    <div class="card">
      <label for="cText" class="muted">Message (up to 280 characters)</label>
      <textarea id="cText" maxlength="280" placeholder="Say something kind or honest"></textarea>
      <div class="row" style="margin-top:12px"><button class="primary" id="cSend">Send</button></div>
      <p id="cMsg" class="muted" role="status"></p></div>`;
  let since = 0, seen = new Set(), timer = null, lastSend = 0, gone = false;
  const log = $('#cLog');
  const draw = list => {
    for (const m of list) {
      if (!m || seen.has(m.id) || typeof m.text !== 'string' || typeof m.handle !== 'string') continue;
      if (c.blocked.includes(m.author)) continue;
      seen.add(m.id); if (typeof m.ts === 'number' && m.ts > since) since = m.ts;
      const mine = m.author === c.id;
      const d = document.createElement('div');
      d.className = 'cmsg' + (mine ? ' mine' : '');
      const who = document.createElement('strong'); who.textContent = mine ? 'You' : m.handle.slice(0, 24);
      const p = document.createElement('p'); p.textContent = m.text.slice(0, 280);
      d.append(who, p);
      if (!mine) {
        const r = document.createElement('button'); r.textContent = 'Report'; r.className = 'linkbtn';
        r.addEventListener('click', () => report(m, d));
        const b = document.createElement('button'); b.textContent = 'Block'; b.className = 'linkbtn';
        b.addEventListener('click', () => { c.blocked.push(m.author); save(); d.remove(); $('#cMsg').textContent = 'Blocked. You will not see their messages.'; });
        d.append(r, b);
      }
      log.append(d);
    }
    if (list.length) log.scrollTop = log.scrollHeight;
    if (!log.children.length) log.textContent = 'No messages yet. Be the first to say hello.';
    else if (log.firstChild.nodeType === 3) log.firstChild.remove();
  };
  const report = (m, el) => {
    fetch(CHAT_URL + '/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room, messageId: String(m.id).slice(0, 60), reporter: c.id }) }).catch(() => {});
    el.remove(); $('#cMsg').textContent = 'Reported and hidden. Thank you for looking out for others.';
  };
  const poll = async () => {
    if (gone || document.hidden) return;
    try {
      const r = await fetch(CHAT_URL + '/messages?room=' + encodeURIComponent(room) + '&since=' + since);
      if (!r.ok) throw 0;
      const list = await r.json();
      if (!gone && Array.isArray(list)) { draw(list.slice(-100)); $('#cMsg').textContent = $('#cMsg').textContent.startsWith('Could not') ? '' : $('#cMsg').textContent; }
    } catch (e) { if (!gone) $('#cMsg').textContent = 'Could not reach the community. Check your connection.'; }
  };
  poll(); timer = setInterval(poll, 5000);
  cleanup = () => { gone = true; clearInterval(timer); };
  $('#cBack').addEventListener('click', () => go('community'));
  $('#cSend').addEventListener('click', async () => {
    const text = $('#cText').value.trim(), msg = $('#cMsg');
    if (!text) return;
    if (Date.now() - lastSend < 3000) { msg.textContent = 'Slow down a little. Try again in a moment.'; return; }
    if (chatUnsafe(text)) { msg.textContent = 'For everyone\'s safety, messages with links, contact details or other platforms are not allowed.'; return; }
    if (CRISIS_RE.test(text)) {
      $('#cWarn').innerHTML = `<div class="banner"><strong>It sounds like things may be very hard right now.</strong> This chat is peer support, not crisis care. Please reach someone trained: <a href="#help" data-tab="help">Get help now</a>.</div>`;
      wireLinks();
    }
    lastSend = Date.now(); $('#cSend').disabled = true; msg.textContent = '';
    try {
      const r = await fetch(CHAT_URL + '/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room, handle: c.handle, author: c.id, text: text.slice(0, 280) }) });
      if (!r.ok) throw 0;
      let held = false;
      try { held = (await r.json()).held === true; } catch (e) { /* older server: ignore */ }
      $('#cText').value = '';
      if (held) msg.textContent = 'Thanks for sharing. A moderator will look at your message before it appears. If you need someone now, tap Get help now.';
      poll();
    } catch (e) { msg.textContent = 'Could not send. Your message is still here.'; }
    $('#cSend').disabled = false;
  });
}
function reducedMotion() {
  return document.documentElement.getAttribute('data-motion') === 'reduce' ||
    (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
let ventMode = 'vent';
function viewVent() {
  const letter = ventMode === 'letter';
  view.innerHTML = `
    <h2>${letter ? 'Unsent letter' : 'Vent and release'}</h2>
    <p class="muted">${letter
      ? 'Write to someone, or to yourself, the things you cannot or should not send. Nothing is sent to anyone.'
      : 'Say it all, as messy or angry as you like. Nothing here is judged, and nothing is saved unless you choose.'}</p>
    <div class="tags" role="group" aria-label="Mode">
      <button data-vm="vent" aria-pressed="${!letter}">Vent</button>
      <button data-vm="letter" aria-pressed="${letter}">Unsent letter</button>
    </div>
    ${careBanner()}
    <div class="card">
      <label for="vtext" class="muted">${letter ? 'Dear …' : 'What do you need to get out?'}</label>
      <textarea id="vtext" maxlength="10000" style="min-height:200px" autocomplete="off"></textarea>
      ${micButton('vtext')}
      <p class="muted">Tip: tap the microphone on your keyboard to speak instead of typing.</p>
      <div class="row"><button class="primary" id="vRelease">Release it</button>
      <button id="vKeep">Keep in my journal</button></div>
      <p id="vMsg" class="muted" role="status"></p>
    </div>`;
  wireMics();
  $('#vtext').focus({ preventScroll: true });
  view.querySelectorAll('[data-vm]').forEach(b => b.addEventListener('click', () => {
    const keep = $('#vtext').value;
    ventMode = b.dataset.vm; viewVent(); $('#vtext').value = keep;
  }));
  $('#vRelease').addEventListener('click', () => {
    const ta = $('#vtext'), t = ta.value;
    if (!t.trim()) { $('#vMsg').textContent = 'Write something first.'; return; }
    const hit = CRISIS_RE.test(t);
    const done = () => {
      if (hit) { care = true; viewVent(); return; }
      ta.value = ''; ta.classList.remove('fade');
      $('#vMsg').textContent = 'Released. It is gone from this screen, and it was never saved. Take a slow breath.';
    };
    if (reducedMotion()) done(); else { ta.classList.add('fade'); setTimeout(done, 750); }
  });
  $('#vKeep').addEventListener('click', () => {
    const t = $('#vtext').value.trim();
    if (!t) { $('#vMsg').textContent = 'Write something first.'; return; }
    db.journal.push({ id: uid(), ts: Date.now(), prompt: letter ? 'Unsent letter' : 'Vent', text: t.slice(0, 10000) });
    if (CRISIS_RE.test(t)) care = true;
    if (!save()) return;
    if (care) { viewVent(); return; }
    $('#vtext').value = '';
    $('#vMsg').textContent = 'Saved to your journal.';
  });
}

/* ---------- Talk it through: a scripted, private reflection (not a person, not an AI) ---------- */
const TALK_Q = [
  'What is on your mind right now?',
  'How is it feeling? A word or two is fine.',
  'What feels hardest about it?',
  'If a friend told you this, what would you say to them?',
  'What is one small thing that might help in the next hour?',
];
const convo = { a: [] };
function viewTalk() {
  const i = convo.a.length, done = i >= TALK_Q.length;
  const bubbles = TALK_Q.slice(0, done ? TALK_Q.length : i + 1).map((q, k) =>
    `<div class="bubble bot">${esc(q)}</div>` +
    (k < convo.a.length ? `<div class="bubble me">${convo.a[k] ? esc(convo.a[k]) : '<em>skipped</em>'}</div>` : '')).join('');
  view.innerHTML = `
    <h2>Talk it through</h2>
    <p class="muted">A guided reflection, like a gentle conversation with yourself. It is not a person or an AI, and nothing is sent anywhere.</p>
    ${done ? careBanner() : ''}
    <div class="chat" aria-live="polite">${bubbles}${done ? '<div class="bubble bot">Thank you for talking it through. You did something kind for yourself.</div>' : ''}</div>
    ${done ? `<div class="row"><button class="primary" id="tSave">Save to my journal</button>
        <button id="tRelease">Let it go</button><button id="tNew">Start over</button></div>
        <p id="tMsg" class="muted" role="status"></p>`
      : `<label for="tin" class="muted">Your answer</label>
        <textarea id="tin" maxlength="1000" style="min-height:90px"></textarea>
        ${micButton('tin')}
        <p class="muted">Tip: tap the microphone on your keyboard to speak.</p>
        <div class="row"><button class="primary" id="tSend">Send</button><button id="tSkip">Skip</button><button id="tStop">Stop</button></div>`}`;
  const next = text => {
    convo.a.push(text);
    if (text && CRISIS_RE.test(text)) care = true;
    viewTalk();
  };
  if (done) {
    $('#tSave').addEventListener('click', () => {
      const text = TALK_Q.map((q, k) => (convo.a[k] ? q + '\n' + convo.a[k] : '')).filter(Boolean).join('\n\n');
      if (!text) { $('#tMsg').textContent = 'There is nothing to save yet.'; return; }
      db.journal.push({ id: uid(), ts: Date.now(), prompt: 'Talk it through', text });
      convo.a = [];
      if (save()) go('journal');
    });
    $('#tRelease').addEventListener('click', () => { convo.a = []; go('cope'); });
    $('#tNew').addEventListener('click', () => { convo.a = []; viewTalk(); });
  } else {
    $('#tSend').addEventListener('click', () => {
      const t = $('#tin').value.trim();
      if (!t) { return; }
      next(t);
    });
    $('#tSkip').addEventListener('click', () => next(''));
    $('#tStop').addEventListener('click', () => { convo.a = []; go('cope'); });
    wireMics();
    $('#tin').focus({ preventScroll: true });
  }
}

/* ---------- Display preferences ---------- */
function applyPrefs() {
  const p = db.prefs || {}, h = document.documentElement;
  h.dataset.text = p.text || 'normal';
  if (p.reduceMotion) h.setAttribute('data-motion', 'reduce'); else h.removeAttribute('data-motion');
  if (p.contrast) h.setAttribute('data-contrast', 'high'); else h.removeAttribute('data-contrast');
  $('#exit').classList.toggle('hidden', !p.quickExit);
}
$('#exit').addEventListener('click', () => { location.replace('https://www.google.com'); });

/* ---------- App lock (PIN) ----------
   The PIN is stored only as a salted PBKDF2 hash. It keeps casual snoopers out;
   it does not encrypt the data stored on the device. */
const b64e = u8 => btoa(String.fromCharCode(...u8));
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function hashPin(pin, saltB64) {
  const salt = saltB64 ? b64d(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256);
  return { salt: b64e(salt), hash: b64e(new Uint8Array(bits)) };
}
function setInert(on) {
  ['.top', '#view', '.tabs'].forEach(s => {
    const el = $(s);
    if (el) { if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert'); }
  });
}
let hiddenAt = 0;
function showLock() {
  if (!db.lock || $('#lock')) return;
  stopMic();
  if (cleanup) { cleanup(); cleanup = null; }
  setInert(true);
  const R = REGIONS[region()];
  const d = document.createElement('div');
  d.id = 'lock';
  d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Struggle is locked');
  d.innerHTML = `<div class="lock-box">
    <h1>Struggle</h1>
    <p class="muted">Enter your PIN to open.</p>
    <label for="lpin" class="muted">PIN</label>
    <input type="password" id="lpin" inputmode="numeric" autocomplete="off" maxlength="8">
    <div class="row" style="margin-top:12px"><button class="primary" id="lgo">Unlock</button>
    ${NATIVE && db.lock.bio ? '<button id="lbio" type="button">Use Face ID</button>' : ''}</div>
    <p id="lmsg" class="muted" role="status"></p>
    <details><summary>Need help now?</summary>
      <p><strong>Emergency: ${esc(R ? R.emergency : 'your local emergency number')}</strong></p>
      ${R ? R.lines.map(lineCard).join('') : '<p>Find a helpline at <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">findahelpline.com</a>.</p>'}
    </details>
    <details><summary>Forgot my PIN</summary>
      <p class="muted">The only way back in is to erase everything on this device and start over.</p>
      <button class="danger" id="lwipe">Erase everything</button></details></div>`;
  document.body.appendChild(d);
  const pin = $('#lpin', d);
  pin.focus();
  const unlock = async () => {
    if (!pin.value) return;
    let ok = false;
    try { ok = (await hashPin(pin.value, db.lock.salt)).hash === db.lock.hash; } catch (e) { ok = false; }
    if (!ok) { $('#lmsg', d).textContent = "That PIN doesn't match."; pin.value = ''; pin.focus(); return; }
    open();
  };
  function open() {
    d.remove(); setInert(false);
    if (!rendered) go(current); else view.focus({ preventScroll: true });
  }
  const bioBtn = $('#lbio', d);
  if (bioBtn) {
    const tryBio = async () => { if (await bioUnlock()) open(); };
    bioBtn.addEventListener('click', tryBio);
    tryBio();
  }
  $('#lgo', d).addEventListener('click', unlock);
  pin.addEventListener('keydown', e => { if (e.key === 'Enter') unlock(); });
  $('#lwipe', d).addEventListener('click', () => {
    if (confirm('Permanently erase ALL your data on this device? This cannot be undone.')) wipeAll();
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (db.lock && hiddenAt && Date.now() - hiddenAt > 30000) showLock();
});
function wipeAll() {
  localStorage.removeItem(KEY);
  clearReminder();
  db = { moods: [], journal: [], seenWelcome: true };
  save(); applyPrefs();
  const l = $('#lock'); if (l) l.remove();
  setInert(false);
  go('today');
}

/* ---------- More: display, lock, summary cards ---------- */
function moreCards() {
  const p = db.prefs || {};
  const canLock = !!(window.crypto && crypto.subtle);
  const lockBody = !canLock ? '<p class="muted">App lock is not available in this browser.</p>'
    : db.lock ? `<p>PIN lock is on. The app asks for it when opened, and after 30 seconds away.</p>
      ${NATIVE ? `<p><label><input type="checkbox" id="pBio"${db.lock.bio ? ' checked' : ''}> Also unlock with Face ID or Touch ID (your PIN still works)</label></p><p id="bioMsg" class="muted" role="status"></p>` : ''}
      <label for="curPin" class="muted">Current PIN</label>
      <input type="password" id="curPin" inputmode="numeric" autocomplete="off" maxlength="8">
      <div class="row" style="margin-top:10px"><button id="lockOff">Turn off lock</button></div>
      <p id="lockMsg" class="muted" role="status"></p>`
    : `<p class="muted">Ask for a PIN when the app opens, and after 30 seconds away. It keeps casual snoopers out, but it does not encrypt your data. If you forget the PIN, the only way back in is to erase everything, so download a backup first.</p>
      <label for="newPin" class="muted">New PIN (4 to 8 digits)</label>
      <input type="password" id="newPin" inputmode="numeric" autocomplete="off" maxlength="8">
      <label for="newPin2" class="muted">Repeat PIN</label>
      <input type="password" id="newPin2" inputmode="numeric" autocomplete="off" maxlength="8">
      <div class="row" style="margin-top:10px"><button id="lockOn">Turn on lock</button></div>
      <p id="lockMsg" class="muted" role="status"></p>`;
  return `
    <div class="card"><h3>Why "Struggle"?</h3>
      <p>Because struggling is not failing. It is part of being human, and saying so out loud is often the first step through it.</p>
      <p class="muted">This app is here to keep you company on the hard days: somewhere private to check in, let things out, and find a next small step. It never replaces people, and it will always point you toward them when you need more.</p></div>
    <div class="card"><h3>About you</h3>
      <label for="pName" class="muted">What should we call you? (optional, stays on this device)</label>
      <input type="text" id="pName" maxlength="30" autocomplete="off" value="${esc(db.name || '')}">
      <div class="row" style="margin-top:10px"><button id="saveName">Save name</button></div>
      <p id="nameMsg" class="muted" role="status"></p></div>
    <div class="card"><h3>Share Struggle</h3>
      <p class="muted">Know someone who might find a private mood tracker useful? Sharing sends only a link. None of your entries.</p>
      <button id="share">Share a link</button>
      <p id="shareMsg" class="muted" role="status"></p></div>
    <div class="card"><h3>Voice input</h3>
      <p class="muted">The Speak button turns your voice into text in your notes. It uses your phone's speech service (Apple or Google), which may send your voice to their servers. Struggle never receives it. It only listens while you have it switched on.</p>
      ${getSR() ? `<p><label><input type="checkbox" id="pVoice"${db.voiceConsent ? ' checked' : ''}> I agree to use voice input</label></p>`
        : '<p class="muted">Not available in this browser. You can still tap the microphone on your phone\'s keyboard to dictate.</p>'}
    </div>
    <div class="card"><h3>Display</h3>
      <label for="pText" class="muted">Text size</label>
      <select id="pText">
        <option value="normal"${!p.text ? ' selected' : ''}>Standard</option>
        <option value="large"${p.text === 'large' ? ' selected' : ''}>Large</option>
        <option value="xlarge"${p.text === 'xlarge' ? ' selected' : ''}>Extra large</option>
      </select>
      <p><label><input type="checkbox" id="pMotion"${p.reduceMotion ? ' checked' : ''}> Reduce motion (keeps the breathing circle still)</label></p>
      <p><label><input type="checkbox" id="pContrast"${p.contrast ? ' checked' : ''}> Higher contrast</label></p>
      <p><label><input type="checkbox" id="pExit"${p.quickExit ? ' checked' : ''}> Show a Quick exit button at the top</label></p>
      <p class="muted">Quick exit leaves the app straight away and opens a neutral web page.</p>
    </div>
    ${NATIVE ? `<div class="card"><h3>Gentle reminder</h3>
      <p class="muted">One quiet notification a day, at a time you choose. It never mentions your mood or anything you wrote. Turn it off any time.</p>
      <p><label><input type="checkbox" id="pRem"${db.reminder ? ' checked' : ''}> Remind me to check in</label></p>
      <label for="pRemTime" class="muted">Time</label>
      <input type="time" id="pRemTime" value="${db.reminder ? String(db.reminder.h).padStart(2, '0') + ':' + String(db.reminder.m).padStart(2, '0') : '20:00'}">
      <p id="remMsg" class="muted" role="status"></p></div>` : ''}
    <div class="card"><h3>App lock</h3>${lockBody}</div>
    <div class="card"><h3>Summary for my therapist</h3>
      <p class="muted">A one-page printout of your mood over time. You choose what to include.</p>
      <button id="toSummary">Make a summary</button></div>
    ${donateCard()}`;
}
function donateCard() {
  if (!/^https:\/\//i.test(DONATE_URL)) return '';
  return `<div class="card soft"><h3>Support Struggle</h3>
    <p class="muted">Struggle is free and private, with no ads. If you would like to help support it, you can leave a tip. It is completely optional, and nothing changes if you don't.</p>
    <a class="btn" href="${esc(DONATE_URL)}" target="_blank" rel="noopener noreferrer">Support Struggle</a>
    <p class="muted" style="margin-top:10px;font-size:.85rem">This opens another website, which handles the payment. Struggle never sees your payment details.</p></div>`;
}
function wireMore() {
  const setPref = (k, v) => {
    db.prefs = db.prefs || {};
    if (v) db.prefs[k] = v; else delete db.prefs[k];
    if (!Object.keys(db.prefs).length) delete db.prefs;
    save(); applyPrefs();
  };
  $('#pText').addEventListener('change', e => setPref('text', e.target.value === 'normal' ? '' : e.target.value));
  $('#pMotion').addEventListener('change', e => setPref('reduceMotion', e.target.checked));
  $('#pContrast').addEventListener('change', e => setPref('contrast', e.target.checked));
  $('#pExit').addEventListener('change', e => setPref('quickExit', e.target.checked));
  $('#toSummary').addEventListener('click', () => go('summary'));
  const pv = $('#pVoice');
  if (pv) pv.addEventListener('change', e => { if (e.target.checked) db.voiceConsent = true; else delete db.voiceConsent; save(); });
  $('#saveName').addEventListener('click', () => {
    const v = $('#pName').value.trim().slice(0, 30);
    if (v) db.name = v; else delete db.name;
    if (save()) $('#nameMsg').textContent = v ? 'Saved. Nice to meet you, ' + v + '.' : 'Name removed.';
  });
  $('#share').addEventListener('click', async () => {
    const url = location.origin + location.pathname.replace(/[^/]*$/, '');
    const data = { title: 'Struggle', text: 'A private mood tracker and coping toolkit. Nothing leaves your phone.', url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(url);
      $('#shareMsg').textContent = 'Link copied.';
    } catch (e) { if (e && e.name !== 'AbortError') $('#shareMsg').textContent = 'Could not share. The link is ' + url; }
  });
  const rem = $('#pRem'), remT = $('#pRemTime');
  if (rem) {
    const apply = async () => {
      const [h, m] = (remT.value || '20:00').split(':').map(Number);
      const msg = $('#remMsg');
      if (!rem.checked) { delete db.reminder; save(); await clearReminder(); msg.textContent = 'Reminder off.'; return; }
      if (await setReminder(h, m)) { db.reminder = { h, m }; save(); msg.textContent = 'Reminder set for ' + remT.value + ' each day.'; }
      else { rem.checked = false; msg.textContent = 'Notifications are turned off for Struggle. You can allow them in Settings > Notifications.'; }
    };
    rem.addEventListener('change', apply);
    remT.addEventListener('change', () => { if (rem.checked) apply(); });
  }
  const bio = $('#pBio');
  if (bio) bio.addEventListener('change', async () => {
    const msg = $('#bioMsg');
    if (!bio.checked) { delete db.lock.bio; save(); msg.textContent = 'Face ID unlock is off.'; return; }
    if (!(await bioAvailable())) { bio.checked = false; msg.textContent = 'Face ID or Touch ID is not set up on this device.'; return; }
    if (await bioUnlock()) { db.lock.bio = true; save(); msg.textContent = 'Face ID unlock is on.'; }
    else { bio.checked = false; msg.textContent = 'That did not work, so Face ID stays off.'; }
  });
  const on = $('#lockOn');
  if (on) on.addEventListener('click', async () => {
    const a = $('#newPin').value, b = $('#newPin2').value, m = $('#lockMsg');
    if (!/^\d{4,8}$/.test(a)) { m.textContent = 'Use 4 to 8 digits.'; return; }
    if (a !== b) { m.textContent = 'The two PINs do not match.'; return; }
    db.lock = await hashPin(a);
    if (save()) viewMore();
  });
  const off = $('#lockOff');
  if (off) off.addEventListener('click', async () => {
    let ok = false;
    try { ok = (await hashPin($('#curPin').value, db.lock.salt)).hash === db.lock.hash; } catch (e) { ok = false; }
    if (ok) { delete db.lock; if (save()) viewMore(); }
    else $('#lockMsg').textContent = 'That PIN is not right.';
  });
}

/* ---------- Summary for a therapist (print / save as PDF) ---------- */
let sum = { days: 30, notes: false, journal: false, plan: false };
function viewSummary() {
  const since = Date.now() - sum.days * 864e5;
  const ms = db.moods.filter(m => m.ts >= since).sort((a, b) => a.ts - b.ts);
  const js = db.journal.filter(j => j.ts >= since).sort((a, b) => a.ts - b.ts);
  const avg = ms.length ? (ms.reduce((a, m) => a + m.mood, 0) / ms.length).toFixed(1) : '–';
  const ft = {};
  ms.forEach(m => m.feelings.forEach(f => { ft[f] = (ft[f] || 0) + 1; }));
  const top = Object.entries(ft).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const noted = ms.filter(m => m.note);
  view.innerHTML = `
    <div class="no-print">
      <h2>Summary for my therapist</h2>
      <p class="muted">Choose what to include, then print it or save it as a PDF. It contains private information, so share it only with people you trust.</p>
      <div class="card">
        <label for="sDays" class="muted">Time period</label>
        <select id="sDays">${[14, 30, 90, 365].map(d => `<option value="${d}"${sum.days === d ? ' selected' : ''}>Last ${d} days</option>`).join('')}</select>
        <p><label><input type="checkbox" id="sNotes"${sum.notes ? ' checked' : ''}> Include my check-in notes</label></p>
        <p><label><input type="checkbox" id="sJournal"${sum.journal ? ' checked' : ''}> Include my journal entries</label></p>
        <p><label><input type="checkbox" id="sPlan"${sum.plan ? ' checked' : ''}> Include my safety plan</label></p>
        <div class="row"><button class="primary" id="sPrint">Print or save as PDF</button><button id="sBack">Back</button></div>
        <p class="muted">If Print does nothing, use your browser's Share menu, then Print.</p>
      </div>
    </div>
    <div class="card" id="report">
      <h2>Mood summary</h2>
      <p class="muted">Last ${sum.days} days, created ${esc(new Date().toLocaleDateString())}. Tracked by the person themself in the Struggle app. This is self-reported and is not a clinical record.</p>
      ${ms.length ? `
        <p><strong>${ms.length}</strong> check-in${ms.length === 1 ? '' : 's'} · average mood <strong>${avg}</strong> out of 5 (1 = awful, 5 = great)</p>
        <ul class="plain">${MOODS.map(m => `<li>${m.l}: ${ms.filter(x => x.mood === m.v).length}</li>`).join('')}</ul>
        ${top.length ? `<p><strong>Most common feelings:</strong> ${top.map(([f, c]) => esc(f) + ' (' + c + ')').join(', ')}</p>` : ''}
        ${chart(Math.min(sum.days, 90))}`
        : '<p>No check-ins in this period.</p>'}
      ${sum.notes && noted.length ? `<h3>Check-in notes</h3>${noted.map(m =>
        `<div class="entry"><div class="meta">${fmt(m.ts)} · ${MOODS[m.mood - 1].l}</div><p>${esc(m.note)}</p></div>`).join('')}` : ''}
      ${sum.journal && js.length ? `<h3>Journal entries</h3>${js.map(j =>
        `<div class="entry"><div class="meta">${fmt(j.ts)}</div><p>${esc(j.text)}</p></div>`).join('')}` : ''}
      ${sum.plan && hasPlan() ? `<h3>Safety plan</h3>${PLAN_FIELDS.filter(f => db.plan[f.k]).map(f =>
        `<div class="entry"><div class="meta">${esc(f.l)}</div><p>${esc(db.plan[f.k])}</p></div>`).join('')}` : ''}
    </div>`;
  const rerender = () => viewSummary();
  $('#sDays').addEventListener('change', e => { sum.days = +e.target.value; rerender(); });
  $('#sNotes').addEventListener('change', e => { sum.notes = e.target.checked; rerender(); });
  $('#sJournal').addEventListener('change', e => { sum.journal = e.target.checked; rerender(); });
  $('#sPlan').addEventListener('change', e => { sum.plan = e.target.checked; rerender(); });
  $('#sPrint').addEventListener('click', () => window.print());
  $('#sBack').addEventListener('click', () => go('more'));
}

/* ---------- boot ---------- */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
// Ask the browser not to clear saved entries when storage is low (it may decline).
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
applyPrefs();
if (db.lock) showLock(); else go('today');
