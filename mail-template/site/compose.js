// New message page. Uses store, loadBox, toast, menu, dialog and the kc* helpers from extras.js.
const $ = id => document.getElementById(id);
const editor = $('editor');
const params = new URLSearchParams(location.search);
const fields = ['to', 'cc', 'bcc', 'subject'];
const SIGNATURE_DEFAULT = { name: 'Pilot test 1', title: 'Corporate Mail', phone: '', email: 'pilot1@kouncard.com' };
const message = { id: params.get('draft') || String(Date.now()), importance: 'Normal', receipt: false, files: [] };
let dirty = false, timer = null, range = null;

function signatureHtml() {
  const s = store.get('signature', SIGNATURE_DEFAULT);
  const phone = s.phone ? `<span>${esc(s.phone)}</span>&nbsp;&nbsp;·&nbsp;&nbsp;` : '';
  return `<div class="signature-block" style="font-family:'Readex Pro',Arial,sans-serif;color:#101C2C">
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;max-width:480px">
      <div><div style="font-size:19px;font-weight:600">${esc(s.name)}</div>
        <div style="width:44px;height:3px;margin:6px 0;background:#6FA8DC"></div>
        <div style="font-size:11px;font-weight:500;letter-spacing:.18em;color:#2F6691">${esc(s.title.toUpperCase())}</div>
        <div style="font-size:12px;color:#5B6475"><b style="color:#101C2C">KounCard</b> Mail</div></div>
      <div style="font-size:30px;font-weight:700;letter-spacing:-.02em">Koun<span style="color:#6FA8DC">Card</span></div>
    </div>
    <div style="max-width:480px;box-sizing:border-box;margin-top:12px;padding:10px 16px;border-radius:10px;background:#101C2C;color:#fff;font-size:12px">${phone}<span>${esc(s.email)}</span>&nbsp;&nbsp;·&nbsp;&nbsp;<span>mail.kouncard.com</span></div>
    <div style="margin-top:8px;font-size:11px;color:#5B6475">This email and any attachments may contain confidential information intended solely for the recipient.</div>
  </div>`;
}

// ---- drafts ----
const findDraft = () => loadBox().Drafts.find(r => r[7] === message.id);
function row() {
  const body = editor.innerText.trim();
  const to = $('to').value.trim();
  const bytes = new Blob([body]).size + message.files.reduce((n, f) => n + f.size, 0);
  const size = bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KiB';
  const data = { to, cc: $('cc').value, bcc: $('bcc').value, subject: $('subject').value, html: editor.innerHTML, importance: message.importance, receipt: message.receipt, files: message.files };
  return [to || '(no recipient)', to, data.subject.trim() || '(no subject)', new Date().toTimeString().slice(0, 5), size, false, body, message.id, data];
}
function writeBox(folder) {
  const box = loadBox();
  box.Drafts = box.Drafts.filter(r => r[7] !== message.id);
  if (folder) box[folder].unshift(row());
  store.set('box', box);
}
function saveDraft() {
  clearTimeout(timer);
  if (!dirty) return;
  writeBox('Drafts');
  dirty = false;
  history.replaceState(null, '', 'compose.html?draft=' + encodeURIComponent(message.id));
  $('status').textContent = 'Draft saved ' + new Date().toTimeString().slice(0, 5);
}
function changed() {
  dirty = true;
  $('status').textContent = 'Saving…';
  clearTimeout(timer);
  timer = setTimeout(saveDraft, 800);
}
const popup = params.has('popup');
const closeFrame = () => parent.postMessage({ kc: 'close' }, '*');
function leave(url) { clearTimeout(timer); dirty = false; if (popup) closeFrame(); else location.href = url; }
function closePopup() { saveDraft(); closeFrame(); }
if (popup) {
  document.documentElement.classList.add('popup');
  document.querySelector('.act.close').onclick = e => { e.preventDefault(); closePopup(); };
  addEventListener('message', e => { if (e.source === parent && e.data?.kc === 'request-close') closePopup(); });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || document.querySelector('.kc-overlay')) return;
    const open = document.querySelector('.kc-menu');
    if (open) open.remove(); else closePopup();
  });
}
addEventListener('pagehide', saveDraft);

// ---- start ----
const saved = findDraft()?.[8];
if (saved) {
  fields.forEach(f => $(f).value = saved[f] || '');
  editor.innerHTML = saved.html;
  Object.assign(message, { importance: saved.importance, receipt: saved.receipt, files: saved.files });
  $('status').textContent = 'Draft restored';
} else {
  fields.forEach(f => $(f).value = params.get(f) || '');
  editor.innerHTML = '<div><br></div>';
}
document.execCommand('styleWithCSS', false, true);

// ---- open / close the message details (the choice is remembered) ----
function showFields(open) {
  $('lines').hidden = !open;
  $('toggleFields').setAttribute('aria-expanded', open);
  $('summary').textContent = 'To: ' + ($('to').value.trim() || '—') + '  ·  Subject: ' + ($('subject').value.trim() || '—');
}
showFields(store.get('fieldsOpen', true));
$('toggleFields').onclick = () => { const open = $('lines').hidden; store.set('fieldsOpen', open); showFields(open); };
$($('to').value || $('lines').hidden ? 'editor' : 'to').focus();
fields.forEach(f => $(f).addEventListener('input', changed));
editor.addEventListener('input', changed);

// ---- send, discard, attachments ----
$('send').onclick = () => {
  const all = ['to', 'cc', 'bcc'].flatMap(f => $(f).value.split(/[,;]/)).map(a => a.trim()).filter(Boolean);
  if (!all.length) { toast('Add a recipient before sending.'); showFields(true); return $('to').focus(); }
  const bad = all.find(a => !/^([^<>]*<)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/.test(a));
  if (bad) { showFields(true); return toast('Check this address: ' + bad); }
  const go = () => { writeBox('Sent'); toast('Added to Sent. Prototype: no email was really sent.'); setTimeout(() => leave('inbox.html?folder=Sent'), 1400); dirty = false; clearTimeout(timer); $('send').disabled = true; };
  if ($('subject').value.trim()) return go();
  dialog('Send without a subject?', '<p class="kc-muted">This message has no subject.</p>', [['Cancel'], ['Send', 'primary', go]]);
};
$('discard').onclick = () => dialog('Discard message?', '<p class="kc-muted">The message and its draft are removed.</p>',
  [['Cancel'], ['Discard', 'primary', () => { writeBox(null); leave('inbox.html'); }]]);

function showFiles() {
  $('attachments').replaceChildren(...message.files.map((f, i) => {
    const chip = document.createElement('span'); chip.textContent = f.name;
    const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Remove ' + f.name);
    x.onclick = () => { message.files.splice(i, 1); showFiles(); changed(); };
    chip.append(x); return chip;
  }));
}
showFiles();
$('attach').onclick = () => $('files').click();
$('files').onchange = e => {
  message.files.push(...[...e.target.files].map(f => ({ name: f.name, size: f.size })));
  e.target.value = ''; showFiles(); changed();
};

// ---- signature, editor and more menus ----
const removeSignature = () => editor.querySelectorAll('.signature-block').forEach(s => s.remove());
function insertSignature() { removeSignature(); editor.insertAdjacentHTML('beforeend', signatureHtml()); changed(); }
function editSignature() {
  const s = store.get('signature', SIGNATURE_DEFAULT);
  dialog('Edit signature', kcInput('Name', 'name', s.name) + kcInput('Job title', 'title', s.title) + kcInput('Phone', 'phone', s.phone, 'tel') + kcInput('Email', 'email', s.email, 'email'),
    [['Cancel'], ['Save', 'primary', d => { store.set('signature', d); insertSignature(); }]]);
}
$('signature').onclick = e => menu(e.currentTarget, [['Insert signature', insertSignature], ['Remove signature', () => { removeSignature(); changed(); }], ['Edit signature…', editSignature]]);
$('editorMenu').onclick = e => menu(e.currentTarget, [
  [editor.spellcheck ? 'Turn spell check off' : 'Turn spell check on', () => { editor.spellcheck = !editor.spellcheck; editor.blur(); editor.focus(); }],
  ['Clear all formatting', () => { editor.innerText = editor.innerText; changed(); }],
  ['Select all text', () => { editor.focus(); document.execCommand('selectAll'); }]
]);
$('more').onclick = e => menu(e.currentTarget, [
  ['Save draft', () => { dirty = true; saveDraft(); toast('Saved in Drafts.'); }],
  ['Save as template', () => { const box = loadBox(); box.Templates.unshift(row()); store.set('box', box); toast('Saved in Templates.'); }],
  [message.receipt ? 'Remove return receipt' : 'Request return receipt', () => { message.receipt = !message.receipt; changed(); toast(message.receipt ? 'Return receipt requested.' : 'Return receipt removed.'); }],
  ['Print', () => print()]
]);

function showImportance() {
  $('importance').textContent = (message.importance === 'Normal' ? 'Importance' : message.importance + ' importance') + ' ▾';
  $('importance').classList.toggle('set', message.importance !== 'Normal');
}
showImportance();
$('importance').onclick = e => menu(e.currentTarget, ['High', 'Normal', 'Low'].map(v => [v, () => { message.importance = v; showImportance(); changed(); }]));
$('from').onclick = e => menu(e.currentTarget, [['Pilot test 1 (pilot1@kouncard.com)', () => {}]]);
$('tone').onclick = () => $('tone').setAttribute('aria-pressed', $('sheet').classList.toggle('dim'));
$('popout').onclick = () => { dirty = true; saveDraft(); const url = 'compose.html?draft=' + encodeURIComponent(message.id); if (!window.open(url, '_blank', 'width=900,height=800')) toast('The browser blocked the new window.'); else if (popup) closeFrame(); };

// ---- contacts ----
const contacts = () => store.get('contacts', null)?.people || [
  { name: 'Pilot Test 2', email: 'pilot2@kouncard.com' }, { name: 'Demo Contact', email: 'contact@example.com' }, { name: 'Pilot test 1', email: 'pilot1@kouncard.com' }];
document.querySelectorAll('.pick').forEach(b => {
  b.innerHTML = '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="15" height="18" rx="2"></rect><circle cx="12.5" cy="10" r="2.5"></circle><path d="M8.5 17c.8-2 2.2-3 4-3s3.200 1 4 3M3 8h3M3 16h3"></path></svg>';
  b.onclick = () => menu(b, contacts().map(c => [`${c.name} (${c.email})`, () => {
    const input = $(b.dataset.for);
    const list = input.value.split(/[,;]/).map(a => a.trim()).filter(Boolean);
    if (!list.includes(c.email)) list.push(c.email);
    input.value = list.join(', '); changed();
  }]));
});

// ---- formatting toolbar ----
document.addEventListener('selectionchange', () => {
  const s = getSelection();
  if (s.rangeCount && editor.contains(s.anchorNode)) range = s.getRangeAt(0).cloneRange();
  document.querySelectorAll('[data-cmd]').forEach(b => {
    if (['bold', 'italic', 'underline', 'insertUnorderedList', 'insertOrderedList'].includes(b.dataset.cmd)) b.classList.toggle('on', editor.contains(s.anchorNode) && document.queryCommandState(b.dataset.cmd));
  });
});
function run(cmd, value) {
  editor.focus();
  if (range) { const s = getSelection(); s.removeAllRanges(); s.addRange(range); }
  document.execCommand(cmd, false, value);
  changed();
}
document.querySelectorAll('.format button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
document.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => run(b.dataset.cmd));
$('font').onchange = e => run('fontName', e.target.value);
$('size').onchange = e => run('fontSize', e.target.value);
$('color').oninput = e => run('foreColor', e.target.value);
$('mark').oninput = e => run('hiliteColor', e.target.value);
$('paste').onclick = async () => {
  try { run('insertText', await navigator.clipboard.readText()); }
  catch { toast('Press Ctrl+V to paste.'); }
};
$('formatMore').onclick = e => menu(e.currentTarget, [
  ['Align left', () => run('justifyLeft')], ['Align center', () => run('justifyCenter')], ['Align right', () => run('justifyRight')],
  ['Right-to-left text', () => { editor.dir = 'rtl'; }], ['Left-to-right text', () => { editor.dir = 'ltr'; }],
  ['Insert link…', () => dialog('Insert link', kcInput('Address', 'url', '', 'url', 'https://'), [['Cancel'], ['Insert', 'primary', d => {
    if (!/^(https?:|mailto:)/i.test(d.url)) { toast('Use an address that starts with https://'); return false; }
    setTimeout(() => range && !range.collapsed ? run('createLink', d.url) : run('insertHTML', `<a href="${esc(d.url)}">${esc(d.url)}</a>`));
  }]])]
]);

// ---- color mode (shared with the other pages) ----
function theme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('themeIcon').setAttribute('d', dark ? 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' : 'M21 13A9 9 0 1111 3a7 7 0 0010 10z');
}
theme(localStorage.getItem('kc-dark') === '1');
$('theme').onclick = () => { const dark = document.documentElement.dataset.theme !== 'dark'; localStorage.setItem('kc-dark', dark ? '1' : '0'); theme(dark); };
