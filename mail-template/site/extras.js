// Options shared by all pages: saved prototype data, dialogs, menus and button actions.
const store = {
  get(k, fallback) { try { const v = localStorage.getItem('kc3-' + k); return v ? JSON.parse(v) : fallback; } catch { return fallback; } },
  set(k, v) { localStorage.setItem('kc3-' + k, JSON.stringify(v)); }
};
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ZOOM = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--z')) || 1;
const ACTIONS = {}; // each page adds its own: name, aria-label or button text -> function(element)

// Message row: [sender, address, subject, date, size, unread, body]
function seedBox() {
  const sp = (id, kind, size) => ['Spamhaus Blocklist Tester', 'Blocklist Tester', `BLT Public ${kind} Test Email (84550:${id})`, '16:28', size, true];
  return {
    Inbox: [
      sp('1034030:dbl-pub', 'Content', '4.6 KiB'), sp('1034029:sbl-pub', 'Content', '4.6 KiB'),
      sp('1034028:dbl-pub-f', 'SMTP', '4.3 KiB'), sp('1034027:dbl-pub-e', 'SMTP', '4.3 KiB'),
      sp('1034026:pbl-pub-ip', 'SMTP', '4.2 KiB'), sp('1034025:xbl-pub-ip', 'SMTP', '4.2 KiB'), sp('1034024:sbl-pub-ip', 'SMTP', '4.2 KiB'),
      ['Spamhaus Blocklist Tester', 'Blocklist Tester', 'Blocklist Tester Verification', '16:18', '4.2 KiB', true],
      ['Microsoft Outlook', 'Microsoft Outlook', 'Microsoft Outlook Test Message', '[date]', '[size]', true],
      ['Pilot test 1', 'pilot1@kouncard.com', '"KOON Shared Contacts Pilot" has been created', '08 Nov', '1.9 KiB', false],
      ['Pilot Test 2', 'pilot2@kouncard.com', 'Accepted invitation: "KOON Calendar Pilot Test"', '08 Nov', '3.2 KiB', false],
      ['pilot2@kouncard.com', 'pilot2@kouncard.com', 'test from outlook', '07 Nov', '3.3 KiB', false],
      ['Demo Contact', 'contact@example.com', 'Re: KOON External SMTP Pilot Test 01 Copy', '04 Nov', '71.3 KiB', false],
      ['Demo Contact', 'contact@example.com', 'KOON-MX-GMAIL-20261104-01', '04 Nov', '70.3 KiB', false],
      ['KOON Synthetic SMTP Probe', 'probe@kouncard.com', 'KOON-INBOUND-448E083D', '04 Nov', '3.5 KiB', false],
      ['Pilot Test 2', 'pilot2@kouncard.com', 'Re: test from 1 to2', '04 Nov', '2.5 KiB', false],
      ['Pilot test 1', 'pilot1@kouncard.com', '"Personal Address Book" has been created', '04 Nov', '1.9 KiB', false],
      ['Pilot test 1', 'pilot1@kouncard.com', '"Personal Calendar" has been created', '04 Nov', '1.9 KiB', false]
    ],
    Sent: [
      ['contact@example.com', 'contact@example.com', 'KOON External SMTP Pilot Test 01 Copy', '04 Nov', '1.2 KiB', false],
      ['Pilot Test 2', 'pilot2@kouncard.com', 'test from 1 to2', '04 Nov', '773 B', false]
    ],
    Drafts: [], Trash: [], Junk: [], Templates: [], Archive: []
  };
}
const loadBox = () => store.get('box', null) || seedBox();

function toast(text) {
  document.querySelector('.kc-toast')?.remove();
  const t = document.createElement('div');
  t.className = 'kc-toast'; t.setAttribute('role', 'status'); t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}
const demo = what => toast(what + ' — prototype only, not connected to the mail server.');

function menu(anchor, items) {
  document.querySelector('.kc-menu')?.remove();
  const m = document.createElement('div'); m.className = 'kc-menu';
  for (const [label, fn] of items) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    b.onclick = () => { m.remove(); fn ? fn() : demo(label); };
    m.append(b);
  }
  document.body.append(m);
  const r = anchor.getBoundingClientRect(), z = ZOOM();
  m.style.left = Math.max(8, Math.min(r.left / z, innerWidth / z - m.offsetWidth - 8)) + 'px';
  m.style.top = Math.max(8, Math.min(r.bottom / z + 4, innerHeight / z - m.offsetHeight - 8)) + 'px';
}
document.addEventListener('pointerdown', e => { const m = document.querySelector('.kc-menu'); if (m && !m.contains(e.target)) m.remove(); });

// buttons: [label, class, handler(data) ] — a button without a class only closes the dialog
function dialog(title, body, buttons = [['Cancel'], ['Save', 'primary']]) {
  const o = document.createElement('div'); o.className = 'kc-overlay';
  o.innerHTML = `<form class="kc-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" novalidate><header><h2>${esc(title)}</h2></header><div class="kc-body">${body}</div>
    <footer class="kc-row">${buttons.map(([l, c], i) => `<button type="button" class="kc-btn ${c || ''}" data-i="${i}">${l}</button>`).join('')}</footer></form>`;
  const form = o.querySelector('form');
  const key = e => { if (e.key === 'Escape') close(); };
  const close = () => { o.remove(); removeEventListener('keydown', key); };
  addEventListener('keydown', key);
  form.onsubmit = e => e.preventDefault();
  o.querySelectorAll('footer button').forEach(b => b.onclick = () => {
    const [label, cls, fn] = buttons[b.dataset.i];
    if (!cls) return close();
    if (fn) { if (fn(Object.fromEntries(new FormData(form))) === false) return; close(); }
    else { close(); demo(title); }
  });
  o.onclick = e => { if (e.target === o) close(); };
  document.body.append(o);
  o.querySelector('input:not([readonly]), textarea, select')?.focus();
}
const kcInput = (label, name = '', value = '', type = 'text', ph = '') => `<label class="kc-field">${label}<input type="${type}" name="${name}" value="${esc(value)}" placeholder="${esc(ph)}"></label>`;
const kcSelect = (label, options, name = '') => `<label class="kc-field">${label}<select name="${name}">${options.map(o => `<option>${o}</option>`).join('')}</select></label>`;
const kcText = (label, name = '') => `<label class="kc-field">${label}<textarea name="${name}" rows="5"></textarea></label>`;
const kcCheck = (label, on = false, name = '') => `<label class="kc-check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}>${label}</label>`;
const kcTable = (head, rows, empty = 'Nothing here yet.') => `<div class="kc-table"><table><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.length ? rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${head.length}" class="kc-muted">${empty}</td></tr>`}</table></div>`;
const kcButton = (label, cls = '') => `<button type="button" class="kc-btn ${cls}">${label}</button>`;
const PROPOSED = '<p class="kc-note">Not in your screenshots — proposed content in the same design.</p>';

// New message opens as a popup over the current page (compose.html in a frame); "to" and "subject" can be passed in
function compose(pre = {}) {
  if (document.querySelector('.kc-compose')) return;
  const o = document.createElement('div'); o.className = 'kc-compose';
  const frame = document.createElement('iframe');
  frame.title = 'New message';
  frame.src = 'compose.html?' + new URLSearchParams([['popup', '1'], ...Object.entries(pre).filter(([, v]) => v)]);
  const back = document.activeElement;
  const ask = () => frame.contentWindow.postMessage({ kc: 'request-close' }, '*');
  const key = e => { if (e.key === 'Escape') ask(); };
  const message = e => {
    if (e.source !== frame.contentWindow || e.data?.kc !== 'close') return;
    removeEventListener('message', message); removeEventListener('keydown', key);
    o.remove(); document.body.style.overflow = '';
    window.kcScreen?.render(); back?.focus?.();
  };
  addEventListener('message', message); addEventListener('keydown', key);
  o.onclick = e => { if (e.target === o) ask(); };
  frame.onload = () => frame.focus();
  o.append(frame); document.body.append(o); document.body.style.overflow = 'hidden';
}
ACTIONS.compose = () => compose();

// every button or "#" link that has no behaviour of its own is handled here
document.addEventListener('click', e => {
  const el = e.target.closest('button, a[href="#"]');
  if (!el || el.onclick || el.closest('.kc-menu') || el.type === 'reset') return;
  if (el.matches('a')) e.preventDefault();
  if (el.closest('.kc-modal') && el.dataset.i !== undefined) return;
  const label = (el.getAttribute('aria-label') || el.textContent).trim();
  const fn = ACTIONS[el.dataset.act] || ACTIONS[label];
  fn ? fn(el) : demo(label);
});
