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

/* ---------- router ---------- */
let current = 'today';
let cleanup = null;
function go(tab) {
  if (cleanup) { cleanup(); cleanup = null; }
  current = tab;
  document.querySelectorAll('.tabs button').forEach(b => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  ({ today: viewToday, journal: viewJournal, cope: viewCope, help: viewHelp, more: viewMore }[tab] || viewToday)();
  window.scrollTo(0, 0);
  view.focus({ preventScroll: true });
}
document.querySelectorAll('[data-tab]').forEach(el =>
  el.addEventListener('click', e => { e.preventDefault(); go(el.dataset.tab); }));

/* ---------- Today / mood ---------- */
function viewToday() {
  let mood = 0;
  const feelings = new Set();
  view.innerHTML = `
    <h2>How are you doing?</h2>
    ${backupNote()}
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
  view.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', () => {
    mood = +b.dataset.v;
    view.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (mood <= 2) $('#moodMsg').innerHTML = 'That sounds hard. If it feels like too much, <a href="#help" data-tab="help">help is a tap away</a>.';
    wireLinks();
  }));
  wireLinks();
  view.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => {
    const f = b.dataset.f;
    feelings.has(f) ? feelings.delete(f) : feelings.add(f);
    b.setAttribute('aria-pressed', feelings.has(f));
  }));
  $('#saveMood').addEventListener('click', () => {
    if (!mood) { $('#moodMsg').textContent = 'Pick how you feel first.'; return; }
    db.moods.push({ id: uid(), ts: Date.now(), mood, feelings: [...feelings], note: $('#note').value.trim() });
    if (save()) viewToday();
  });
}
function backupNote() {
  const n = db.moods.length + db.journal.length;
  const stale = !db.lastBackup || Date.now() - db.lastBackup > 14 * 864e5;
  if (n < 3 || !stale) return '';
  return '<div class="banner">Your entries live only on this device. <a href="#more" data-tab="more">Download a backup</a> so you don\'t lose them.</div>';
}
function wireLinks() {
  view.querySelectorAll('[data-tab]:not(button)').forEach(el =>
    el.addEventListener('click', e => { e.preventDefault(); go(el.dataset.tab); }));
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
    <p class="muted">Average ${mean} / 5 across ${total.length} check-in${total.length === 1 ? '' : 's'}. Higher is better.</p>`;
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
});

/* ---------- Journal ---------- */
function viewJournal() {
  const prompt = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];
  view.innerHTML = `
    <h2>Journal</h2>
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
function viewHelp() {
  view.innerHTML = `
    <h2>Get help now</h2>
    <div class="banner"><strong>If you might act on thoughts of harming yourself, or someone is in immediate danger, call your local emergency number (911 in the US) now.</strong></div>
    <div class="card"><div class="resource"><div><h3>988 Suicide &amp; Crisis Lifeline</h3>
      <p class="muted">US. Free, 24/7. Call or text 988.</p></div>
      <div class="row"><a class="btn primary" href="tel:988">Call 988</a><a class="btn" href="sms:988">Text 988</a></div></div></div>
    <div class="card"><div class="resource"><div><h3>Crisis Text Line</h3>
      <p class="muted">US. Text HOME to 741741, 24/7.</p></div>
      <a class="btn" href="sms:741741?&body=HOME">Text 741741</a></div></div>
    <div class="card"><div class="resource"><div><h3>Veterans Crisis Line</h3>
      <p class="muted">Dial 988, then press 1. Or text 838255.</p></div>
      <a class="btn" href="sms:838255">Text 838255</a></div></div>
    <h2 style="margin-top:1.2em">Talk with real people</h2>
    <p class="muted">These are run by trained staff and volunteers, not by Struggle. They are for support, not emergencies. In a crisis, use the options above.</p>
    <div class="card"><div class="resource"><div><h3>NAMI HelpLine</h3>
      <p class="muted">US. Peer-run information and support. Call 1-800-950-6264, weekdays. Or text HELPLINE to 62640.</p></div>
      <div class="row"><a class="btn" href="tel:18009506264">Call</a><a class="btn" href="sms:62640?&body=HELPLINE">Text</a></div></div></div>
    <div class="card"><div class="resource"><div><h3>Warmlines</h3>
      <p class="muted">Free peer-support phone lines for when you need to talk but are not in crisis. Find one near you.</p></div>
      <a class="btn" href="https://warmline.org" target="_blank" rel="noopener noreferrer">Find a warmline</a></div></div>
    <div class="card"><div class="resource"><div><h3>Peer support groups</h3>
      <p class="muted">Find free online and local groups through Mental Health America.</p></div>
      <a class="btn" href="https://mhanational.org/find-support-groups" target="_blank" rel="noopener noreferrer">Find a group</a></div></div>
    <div class="card"><div class="resource"><div><h3>7 Cups</h3>
      <p class="muted">Free chat with trained volunteer listeners. Not for crises.</p></div>
      <a class="btn" href="https://www.7cups.com" target="_blank" rel="noopener noreferrer">Open 7 Cups</a></div></div>
    <div class="card"><h3>Outside the US</h3>
      <p>Find a helpline in your country at <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">findahelpline.com</a>.</p></div>
    <div class="card"><h3>Your own contacts</h3>
      <p class="muted">Add a person you trust. It stays on this device.</p>
      ${db.contact ? `<p><strong>${esc(db.contact.name)}</strong></p><div class="row">
        <a class="btn primary" href="tel:${encodeURIComponent(db.contact.phone)}">Call</a>
        <a class="btn" href="sms:${encodeURIComponent(db.contact.phone)}">Text</a>
        <button id="rmContact" class="danger">Remove</button></div>`
      : `<label class="muted" for="cName">Name</label><input type="text" id="cName" maxlength="60">
         <label class="muted" for="cPhone">Phone</label><input type="text" id="cPhone" inputmode="tel" maxlength="30">
         <div class="row" style="margin-top:12px"><button class="primary" id="addContact">Save contact</button></div>
         <p id="cMsg" class="muted" role="status"></p>`}
    </div>
    <p class="muted">Struggle is a self-help tool. It is not therapy, a diagnosis, or emergency care.</p>`;
  const add = $('#addContact');
  if (add) add.addEventListener('click', () => {
    const name = $('#cName').value.trim(), phone = $('#cPhone').value.trim();
    if (!name || !/^[+\d][\d\s().-]{2,}$/.test(phone)) { $('#cMsg').textContent = 'Enter a name and a valid phone number.'; return; }
    db.contact = { name, phone };
    if (save()) viewHelp();
  });
  const rm = $('#rmContact');
  if (rm) rm.addEventListener('click', () => { delete db.contact; if (save()) viewHelp(); });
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
      <p class="muted">Permanently removes all check-ins, journal entries and your contact from this device.</p>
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
        db = c;
        if (save()) go('today');
      } catch (err) { alert('That file is not a valid Struggle backup.'); }
    };
    r.readAsText(f);
  });
  $('#wipe').addEventListener('click', () => {
    if (confirm('Permanently delete ALL your data on this device? This cannot be undone.')) {
      localStorage.removeItem(KEY); db = { moods: [], journal: [] }; go('today');
    }
  });
}

/* ---------- boot ---------- */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
go('today');
