'use strict';
/* Struggle: private mood tracker, journal and coping toolkit.
   All data lives in this browser's localStorage. Nothing is sent anywhere. */

const KEY = 'struggle.v1';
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
   IMPORTANT: confirm every number against the organisation's own website before release. */
const REGIONS = {
  US: { name: 'United States', emergency: '911', lines: [
    { t: '988 Suicide & Crisis Lifeline', n: 'Free, 24/7. Call or text 988.', b: [['Call 988', 'tel:988', 1], ['Text 988', 'sms:988']] },
    { t: 'Crisis Text Line', n: 'Text HOME to 741741, 24/7.', b: [['Text 741741', 'sms:741741?&body=HOME']] },
    { t: 'Veterans Crisis Line', n: 'Dial 988, then press 1. Or text 838255.', b: [['Text 838255', 'sms:838255']] },
  ] },
  CA: { name: 'Canada', emergency: '911', lines: [
    { t: '988 Suicide Crisis Helpline', n: 'Free, 24/7. Call or text 988.', b: [['Call 988', 'tel:988', 1], ['Text 988', 'sms:988']] },
    { t: 'Crisis Text Line', n: 'Text HOME to 741741, 24/7.', b: [['Text 741741', 'sms:741741?&body=HOME']] },
  ] },
  GB: { name: 'United Kingdom', emergency: '999', lines: [
    { t: 'Samaritans', n: 'Free, 24/7. Call 116 123.', b: [['Call 116 123', 'tel:116123', 1]] },
    { t: 'Shout', n: 'Free, 24/7 text support. Text SHOUT to 85258.', b: [['Text 85258', 'sms:85258?&body=SHOUT']] },
  ] },
  IE: { name: 'Ireland', emergency: '112 or 999', lines: [
    { t: 'Samaritans', n: 'Free, 24/7. Call 116 123.', b: [['Call 116 123', 'tel:116123', 1]] },
    { t: '50808 text service', n: 'Free, 24/7 text support. Text HELLO to 50808.', b: [['Text 50808', 'sms:50808?&body=HELLO']] },
  ] },
  AU: { name: 'Australia', emergency: '000', lines: [
    { t: 'Lifeline', n: '24/7. Call 13 11 14, or text 0477 13 11 14.', b: [['Call 13 11 14', 'tel:131114', 1], ['Text', 'sms:0477131114']] },
    { t: 'Suicide Call Back Service', n: 'Free counselling by phone, 24/7. Call 1300 659 467.', b: [['Call', 'tel:1300659467']] },
  ] },
  NZ: { name: 'New Zealand', emergency: '111', lines: [
    { t: '1737, Need to talk?', n: 'Free call or text 1737, 24/7.', b: [['Call 1737', 'tel:1737', 1], ['Text 1737', 'sms:1737']] },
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
const CRISIS_RE = new RegExp([
  'kill(ing)? myself', 'suicid\\w*', 'end (it all|my life|things)', 'want(ed)? to die', 'wanna die',
  "(don'?t|do not) want to (be here|live|exist|be alive)", 'better off (dead|without me)',
  '(hurt|harm|cut) myself', 'self[- ]?harm', 'no reason to (live|go on)', "can'?t go on", 'take my own life',
].join('|'), 'i');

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
  if (typeof d.region === 'string' && (REGIONS[d.region] || d.region === 'OTHER')) out.region = d.region;
  if (d.seenWelcome === true) out.seenWelcome = true;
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

/* ---------- router ---------- */
let current = 'today';
let cleanup = null;
let care = false; // show the gentle "support is here" note after worrying language
function go(tab) {
  if (cleanup) { cleanup(); cleanup = null; }
  current = tab;
  const hl = tab === 'plan' ? 'help' : tab;
  document.querySelectorAll('.tabs button').forEach(b => {
    const on = b.dataset.tab === hl;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  if (!db.seenWelcome && tab === 'today') viewWelcome();
  else ({ today: viewToday, journal: viewJournal, cope: viewCope, help: viewHelp, plan: viewPlan, more: viewMore }[tab] || viewToday)();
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
      <p>A quiet place to check in with yourself, write things down, and find ways to feel a little steadier.</p>
      <ul class="plain">
        <li><strong>Private.</strong> Everything stays on this device. No account, no uploads.</li>
        <li><strong>Not therapy.</strong> Struggle is a self-help tool, not medical care or emergency help.</li>
        <li><strong>Help is always close.</strong> The orange <em>Need help now?</em> button at the top opens crisis lines and your safety plan from any screen.</li>
      </ul>
      <div class="row" style="margin-top:14px">
        <button class="primary" id="start">Get started</button>
        <button id="wHelp">See where to get help</button>
      </div>
    </div>`;
  $('#start').addEventListener('click', () => { db.seenWelcome = true; save(); go('today'); });
  $('#wHelp').addEventListener('click', () => { db.seenWelcome = true; save(); go('help'); });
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
function backupNote() {
  const n = db.moods.length + db.journal.length;
  const stale = !db.lastBackup || Date.now() - db.lastBackup > 14 * 864e5;
  if (n < 3 || !stale) return '';
  return '<div class="banner">Your entries live only on this device. <a href="#more" data-tab="more">Download a backup</a> so you don\'t lose them.</div>';
}

/* ---------- Today / mood ---------- */
function viewToday() {
  let mood = 0;
  const feelings = new Set();
  view.innerHTML = `
    <h2>How are you doing?</h2>
    ${careBanner()}${patternNote()}${backupNote()}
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
      <div class="row" style="margin-top:12px"><button class="primary" id="saveMood">Save check-in</button></div>
      <p id="moodMsg" class="muted" role="status"></p>
    </div>
    <div class="card"><h3>Last 14 days</h3>${chart()}</div>
    <div class="card"><h3>Recent check-ins</h3>${recentMoods()}</div>`;
  wireLinks();
  view.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => {
    mood = +b.dataset.v;
    view.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (mood <= 2) {
      $('#moodMsg').innerHTML = 'That sounds hard. If it feels like too much, <a href="#help" data-tab="help">help is a tap away</a>.';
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
    if (save()) viewToday();
  });
}
function recentMoods() {
  const items = db.moods.slice(-5).reverse();
  if (!items.length) return '<p class="muted">No check-ins yet. Your first one takes ten seconds.</p>';
  return items.map(m => {
    const mo = MOODS[m.mood - 1];
    return `<div class="entry"><div class="meta">${fmt(m.ts)}</div>
      <div><span aria-hidden="true">${mo.e}</span> <strong>${mo.l}</strong>${m.feelings.length ? ' · ' + m.feelings.map(esc).join(', ') : ''}</div>
      ${m.note ? `<p>${esc(m.note)}</p>` : ''}
      <button class="danger" data-del-mood="${m.id}" style="min-height:36px;padding:4px 10px;font-size:.85rem">Delete</button></div>`;
  }).join('');
}
function chart() {
  const days = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(dayKey(d)); }
  const avg = days.map(k => {
    const xs = db.moods.filter(m => dayKey(new Date(m.ts)) === k).map(m => m.mood);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  });
  if (avg.every(v => v === null)) return '<p class="muted">Your mood chart will appear after your first check-in.</p>';
  const W = 300, H = 120, px = 14, py = 12;
  const x = i => px + i * (W - 2 * px) / 13;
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
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mood over the last 14 days, average ${mean} out of 5">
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
});

/* ---------- Journal ---------- */
function viewJournal() {
  const prompt = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];
  view.innerHTML = `
    <h2>Journal</h2>
    ${careBanner()}
    <div class="card">
      <p class="muted" id="promptText">${esc(prompt)}</p>
      <label for="jtext" class="muted">Write freely. It stays on this device.</label>
      <textarea id="jtext" style="min-height:160px" maxlength="10000"></textarea>
      <div class="row" style="margin-top:12px">
        <button class="primary" id="saveJ">Save entry</button>
        <button id="newPrompt">Another prompt</button>
      </div>
      <p id="jMsg" class="muted" role="status"></p>
    </div>
    <div class="card"><h3>Past entries</h3>
      ${db.journal.length ? db.journal.slice().reverse().map(j => `
        <div class="entry"><div class="meta">${fmt(j.ts)}${j.prompt ? ' · ' + esc(j.prompt) : ''}</div>
        <p>${esc(j.text)}</p>
        <button class="danger" data-del-j="${j.id}" style="min-height:36px;padding:4px 10px;font-size:.85rem">Delete</button></div>`).join('')
        : '<p class="muted">Nothing here yet.</p>'}
    </div>`;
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
    <div class="card">
      <h3>Slow breathing</h3>
      <p class="muted">In for 4, hold for 2, out for 6. A longer out-breath helps the body settle.</p>
      <div class="breath-wrap"><div class="breath" id="breath" aria-hidden="true"><span id="bLabel">Ready</span></div></div>
      <p id="bLive" class="muted" role="status" style="text-align:center"></p>
      <div class="row" style="justify-content:center"><button class="primary" id="bToggle">Start</button></div>
    </div>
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
    </div>`;
  wireLinks();
  let timer = null, running = false;
  const el = $('#breath'), label = $('#bLabel'), live = $('#bLive'), btn = $('#bToggle');
  const steps = [['in', 'Breathe in', 4000], ['hold', 'Hold', 2000], ['out', 'Breathe out', 6000]];
  function stop() {
    running = false; clearTimeout(timer);
    el.className = 'breath'; label.textContent = 'Ready'; live.textContent = ''; btn.textContent = 'Start';
  }
  function run(i) {
    if (!running) return;
    const [cls, text, ms] = steps[i % 3];
    el.className = 'breath ' + cls; label.textContent = text; live.textContent = text;
    timer = setTimeout(() => run(i + 1), ms);
  }
  btn.addEventListener('click', () => {
    if (running) { stop(); return; }
    running = true; btn.textContent = 'Stop'; run(0);
  });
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
    <div class="card"><div class="resource"><div><h3>Peer support groups</h3>
      <p class="muted">Find free online and local groups through Mental Health America.</p></div>
      <a class="btn" href="https://mhanational.org/find-support-groups" target="_blank" rel="noopener noreferrer">Find a group</a></div></div>` : ''}
    <div class="card"><div class="resource"><div><h3>7 Cups</h3>
      <p class="muted">Free chat with trained volunteer listeners. Not for crises.</p></div>
      <a class="btn" href="https://www.7cups.com" target="_blank" rel="noopener noreferrer">Open 7 Cups</a></div></div>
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
    <div class="card"><h3>Delete everything</h3>
      <p class="muted">Permanently removes all check-ins, journal entries, your safety plan and your contact from this device.</p>
      <button class="danger" id="wipe">Delete all my data</button></div>`;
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
      localStorage.removeItem(KEY); db = { moods: [], journal: [], seenWelcome: true }; save(); go('today');
    }
  });
}

/* ---------- boot ---------- */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
go('today');
