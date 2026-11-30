// Account tabs: Quarantine, Spam email aliases, Spam filter, App passwords, Pushover API.
const MC_DEFAULT = { aliases: [], allow: [], deny: [], low: 8, high: 15, apps: [{ id: 1, name: 'outlook', protocols: ['IMAP', 'SMTP', 'EAS/ActiveSync', 'DAV', 'POP3', 'Sieve'], active: true }], push: { token: '', key: '', title: 'Mail', text: "You've got mail 📧", senders: '', sound: 'Pushover (default)', active: false, regex: '', priority: false, onlyPriority: false } };
let mc = store.get('mc', null) || structuredClone(MC_DEFAULT);
let mcAdvanced = false;
const mcSave = screen => { store.set('mc', mc); screen.render(); };
const PROTOCOLS = MC_DEFAULT.apps[0].protocols;

const act = (label, name, cls = '', extra = '') => `<button type="button" class="kc-btn ${cls}" data-act="${name}" ${extra}>${label}</button>`;
const bulk = (t, extra = '') => `<div class="kc-row">${act('✓✓ Toggle all', 'mcToggle', '', `data-t="${t}"`)}${act('Actions ▾', 'mcActions', '', `data-t="${t}"`)}${extra}</div>`;
const card = (title, body, head = '') => `<section class="mc-card"><div class="mc-head"><h1>${title}</h1>${head}</div><div class="mc-content">${body}</div></section>`;

// searchable table with "Show N entries", the empty message and pager from the original pages
function grid(t, columns, rows, pager = ['Previous', 'Next']) {
  const n = rows.length;
  const pages = n ? '<span class="kc-btn primary mc-page">1</span>' : '';
  return `<div class="mc-grid" data-grid="${t}">
    <div class="mc-tools"><label>Search: <input type="search" aria-label="Search ${t}" data-search></label><label>Show <select aria-label="Show entries ${t}" data-size><option>10</option><option selected>25</option><option>50</option><option>100</option></select> entries</label></div>
    <div class="kc-table"><table><thead><tr><th></th>${columns.map(c => `<th><button type="button" class="mc-sort" data-sort>${c} <span aria-hidden="true">↕</span></button></th>`).join('')}</tr></thead>
    <tbody>${rows.map(r => `<tr data-row><td><input type="checkbox" aria-label="Select ${t} ${r.id}" data-id="${r.id}"></td>${r.cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}
    <tr data-none ${n ? 'hidden' : ''}><td colspan="${columns.length + 1}" class="mc-none">No data available in table</td></tr></tbody></table></div>
    <div class="mc-tools"><span data-info>Showing ${n ? 1 : 0} to ${n} of ${n} entries</span><div class="kc-row"><button type="button" class="kc-btn" disabled>${pager[0]}</button>${pages}<button type="button" class="kc-btn" disabled>${pager[1]}</button></div></div></div>`;
}
const rowActions = (t, id) => `<div class="kc-row" style="flex-wrap:nowrap">${t === 'apps' ? act('✎ Edit', 'mcEdit', '', `data-id="${id}"`) : ''}${act('Remove', 'mcRemove', 'danger', `data-t="${t}" data-id="${id}"`)}</div>`;

function ruleList(t, title, text) {
  return `<div class="kc-stack" style="gap:8px;min-width:0"><h2>${title}</h2><p class="kc-muted">${text}</p>
    <div class="kc-row" style="flex-wrap:nowrap"><input class="mc-input" id="add-${t}" aria-label="${title} address" placeholder="*@example.org">${act('+ Add item', 'mcAdd', '', `data-t="${t}"`)}</div>
    ${grid(t, ['ID', 'Rule', 'Scope', 'Action'], mc[t].map(r => ({ id: r.id, cells: [r.id, esc(r.rule), 'mailbox', rowActions(t, r.id)] })))}
    ${bulk(t, act('Remove', 'mcRemoveSelected', 'danger', `data-t="${t}"`))}</div>`;
}
const legend = () => `<div class="mc-legend"><div><span class="mc-tag green">&lt; ${mc.low}</span>Green: this message is not spam</div><div><span class="mc-tag yellow">${mc.low} - ${mc.high}</span>Yellow: this message may be spam, will be tagged as spam and moved to your junk folder</div><div><span class="mc-tag red">&gt; ${mc.high}</span>Red: This message is spam and will be rejected by the server</div></div>`;
const pField = (label, name, ph = '', hint = '') => `<label class="kc-field"><span>${label}${hint}</span><input name="${name}" aria-label="${label}" value="${esc(mc.push[name])}" placeholder="${ph}"></label>`;
const pCheck = (label, name) => `<label class="kc-check"><input type="checkbox" name="${name}" aria-label="${label}" ${mc.push[name] ? 'checked' : ''}>${label}</label>`;

const MC_PANELS = {
  Quarantine: () => card('Quarantine', `${bulk('quarantine')}
    <p class="mc-text">The quarantine system will save rejected mail to the database (the sender will <i>not</i> be given the impression of a delivered mail) as well as mail, that is delivered as copy into the Junk folder of a mailbox.<br>"Learn as spam and delete" will learn a message as spam via Bayesian theorem and also calculate fuzzy hashes to deny similar messages in the future.<br>Please be aware that learning multiple messages can be - depending on your system - time consuming.<br>Denylisted elements are excluded from the quarantine.</p>
    <div class="mc-info" role="note">The current system configuration disables the quarantine functionality. Please set "retentions per mailbox" and a "maximum size" for quarantine elements.</div>
    ${grid('quarantine', ['ID', 'Rspamd QID', 'Sender (SMTP)', 'Subject', 'Rspamd result', 'Recipient', 'Danger', 'Score', 'Notified', 'Received', 'Action'], [], ['First', 'Last'])}
    ${bulk('quarantine')}`, act('Refresh', 'mcRefresh')),
  'Spam email aliases': () => card('Spam email aliases', `<p class="mc-text">A spam alias is a temporary email address that can be used to protect real email addresses.<br>Optionally, an expiration time can be set so that the alias is automatically deactivated after the defined period, effectively disposing of abused or leaked addresses.</p>
    ${grid('aliases', ['Alias', 'Description', 'Valid until', 'Created on', 'Action'], mc.aliases.map(a => ({ id: a.id, cells: [esc(a.alias), '—', a.until, a.created, rowActions('aliases', a.id)] })))}
    ${bulk('aliases', act('+ Generate random alias, 1 year ▾', 'mcGenerate', 'primary'))}`),
  'Spam filter': () => card('Spam filter', `<h2>Rating</h2>
    <div class="mc-rating" style="--low:${(mc.low / 30) * 100}%;--high:${(mc.high / 30) * 100}%"><input type="range" min="0" max="30" value="${mc.low}" aria-label="Spam score threshold" data-score="low"><input type="range" min="0" max="30" value="${mc.high}" aria-label="Reject score threshold" data-score="high"></div>
    <div id="legend">${legend()}</div>
    <div class="kc-row">${act('Save changes', 'mcSaveScore', 'primary')}${act('Reset to server default', 'mcResetScore')}</div><hr>
    <div class="mc-two">${ruleList('allow', 'Allowlist', 'Allowlisted email addresses are programmed to <b>never</b> classify as spam. Wildcards may be used. A filter is only applied to direct aliases (aliases with a single target mailbox) excluding catch-all aliases and a mailbox itself.')}
    ${ruleList('deny', 'Denylist', 'Denylisted email addresses to <b>always</b> classify as spam and reject. Rejected mail will <b>not</b> be copied to quarantine. Wildcards may be used. A filter is only applied to direct aliases (aliases with a single target mailbox) excluding catch-all aliases and a mailbox itself.')}</div>`),
  'App passwords': () => {
    const buttons = bulk('apps', act('+ Create app password', 'mcCreate', 'primary'));
    return card('App passwords', `${buttons}<p class="mc-text">App passwords are alternative passwords for your IMAP, SMTP, CalDAV, CardDAV and EAS login. The username remains unchanged. SOGo webmail is not available through app passwords.</p>
      ${grid('apps', ['ID', 'App name', 'Allowed protocols', 'Active', 'Action'], mc.apps.map(a => ({ id: a.id, cells: [a.id, esc(a.name), a.protocols.map(p => `<span class="mc-code">${p}</span>`).join(' '), a.active ? '✓' : '✕', rowActions('apps', a.id)] })))}
      ${buttons}`);
  },
  'Pushover API': () => card('Pushover API', `<div class="mc-push"><span class="mc-p" aria-hidden="true">P</span><form class="kc-stack" id="push" onsubmit="return false">
    <p class="mc-text">Push notification settings will apply to all clean (non-spam) mail delivered to <b>pilot1@kouncard.com</b> including aliases (shared, non-shared, tagged).</p>
    <p class="mc-text">When no sender filter is defined, all mails will be considered.<br>Regex filters as well as exact sender checks can be defined individually and will be considered sequentially. They do not depend on each other.<br>Useable variables for text and title (please take note of data protection policies): ${['SUBJECT', 'SENDER', 'SENDER_ADDRESS', 'SENDER_NAME', 'TO_NAME', 'TO_ADDRESS', 'MSG_ID'].map(v => `<span class="mc-code">{${v}}</span>`).join(', ')}</p>
    <div class="kc-grid mc-pair">${pField('API Token/Key (Application)', 'token')}${pField('User/Group Key', 'key')}${pField('Notification title', 'title')}${pField('Notification text', 'text')}</div>
    ${pField('Consider the following sender email addresses', 'senders', 'sender1@example.com, sender2@example.com', ' <small>(comma-separated)</small>')}
    <label class="kc-field" style="max-width:360px">Sound<select name="sound" aria-label="Sound">${['Pushover (default)', 'Bike', 'Bugle', 'Cash register', 'Magic', 'None (silent)'].map(o => `<option ${o === mc.push.sound ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    ${pCheck('Active', 'active')}
    <button type="button" class="mc-adv" data-act="mcAdvanced" aria-expanded="${mcAdvanced}">${mcAdvanced ? '⊟' : '⊞'} Advanced settings</button>
    <div class="kc-stack" ${mcAdvanced ? '' : 'hidden'}>${pField('Consider sender regex', 'regex', '/(.*@)?example\\.com$/i')}${pCheck('Set high priority for important mail', 'priority')}${pCheck('Only notify for high priority mail', 'onlyPriority')}</div><hr>
    <div class="kc-row">${act('Save changes', 'mcSavePush', 'primary')}${act('✓✓ Verify credentials', 'mcVerify')}${act('Remove', 'mcRemovePush', 'danger')}</div></form></div>`)
};

const selected = t => [...document.querySelectorAll(`[data-grid="${t}"] input[data-id]:checked`)].map(c => +c.dataset.id);
function removeRows(screen, t, ids) {
  if (!ids.length) return toast('Select at least one row first.');
  dialog('Remove ' + ids.length + (ids.length > 1 ? ' items?' : ' item?'), '<p class="kc-muted">This only changes the prototype data in this browser.</p>', [['Cancel'], ['Remove', 'danger', () => { mc[t] = mc[t].filter(r => !ids.includes(r.id)); mcSave(screen); }]]);
}
const nextId = list => Math.max(0, ...list.map(r => r.id)) + 1;
function appDialog(screen, app) {
  dialog(app ? 'Edit app password' : 'Create app password',
    kcInput('App name', 'name', app?.name) + (app ? '' : kcInput('Password', 'p1', '', 'password') + kcInput('Confirmation password', 'p2', '', 'password')) +
    '<div class="kc-grid">' + PROTOCOLS.map(p => kcCheck(p, app ? app.protocols.includes(p) : true, p)).join('') + '</div>' + kcCheck('Active', app ? app.active : true, 'active'),
    [['Cancel'], ['Save', 'primary', d => {
      if (!d.name.trim()) { toast('Enter an app name.'); return false; }
      if (!app && (!d.p1 || d.p1 !== d.p2)) { toast('Enter the same password twice.'); return false; }
      // the password is never stored: this is a prototype
      const next = { name: d.name.trim(), protocols: PROTOCOLS.filter(p => d[p]), active: !!d.active };
      if (app) Object.assign(app, next); else mc.apps.push({ id: nextId(mc.apps), ...next });
      mcSave(screen);
    }]]);
}

function mcActions(screen) {
  const day = d => d.toLocaleDateString('en-GB');
  Object.assign(ACTIONS, {
    mcRefresh: () => toast('Quarantine is up to date.'),
    mcToggle: el => { const boxes = [...document.querySelectorAll(`[data-grid="${el.dataset.t}"] input[data-id]`)]; if (!boxes.length) return toast('There are no rows to select.'); const on = !boxes.every(b => b.checked); boxes.forEach(b => b.checked = on); },
    mcActions: el => {
      const t = el.dataset.t;
      if (t === 'quarantine') return menu(el, [['Release'], ['Learn as ham'], ['Learn as spam and delete'], ['Remove']]);
      if (t === 'apps') { const set = on => { const ids = selected(t); if (!ids.length) return toast('Select at least one row first.'); mc.apps.forEach(a => { if (ids.includes(a.id)) a.active = on; }); mcSave(screen); }; return menu(el, [['Activate', () => set(true)], ['Deactivate', () => set(false)], ['Remove', () => removeRows(screen, t, selected(t))]]); }
      menu(el, [['Remove', () => removeRows(screen, t, selected(t))]]);
    },
    mcRemove: el => removeRows(screen, el.dataset.t, [+el.dataset.id]),
    mcRemoveSelected: el => removeRows(screen, el.dataset.t, selected(el.dataset.t)),
    mcAdd: el => { const t = el.dataset.t, box = document.getElementById('add-' + t), rule = box.value.trim(); if (!rule.includes('@')) return toast('Enter an address, for example *@example.org'); mc[t].push({ id: nextId(mc[t]), rule }); box.value = ''; mcSave(screen); },
    mcGenerate: el => menu(el, [['1 hour', 1 / 24], ['1 day', 1], ['1 week', 7], ['1 month', 30], ['1 year', 365]].map(([label, days]) => [label, () => {
      const now = new Date(); mc.aliases.push({ id: nextId(mc.aliases), alias: Math.random().toString(36).slice(2, 10) + '@kouncard.com', created: day(now), until: day(new Date(now.getTime() + days * 86400000)) }); mcSave(screen);
    }])),
    mcCreate: () => appDialog(screen),
    mcEdit: el => appDialog(screen, mc.apps.find(a => a.id === +el.dataset.id)),
    mcSaveScore: () => { store.set('mc', mc); toast('Rating saved (prototype).'); },
    mcResetScore: () => { mc.low = 8; mc.high = 15; document.querySelector('[data-score=low]').value = 8; document.querySelector('[data-score=high]').value = 15; mcSave(screen); },
    mcAdvanced: () => { mcAdvanced = !mcAdvanced; screen.render(); },
    mcSavePush: () => { const f = document.getElementById('push'); for (const e of f.querySelectorAll('[name]')) mc.push[e.name] = e.type === 'checkbox' ? e.checked : e.value; store.set('mc', mc); toast('Pushover settings saved (prototype).'); },
    mcVerify: () => demo('Verify credentials'),
    mcRemovePush: () => dialog('Remove Pushover settings?', '<p class="kc-muted">The fields return to their defaults.</p>', [['Cancel'], ['Remove', 'danger', () => { mc.push = structuredClone(MC_DEFAULT.push); document.getElementById('push')?.remove(); mcSave(screen); }]])
  });
}

// search, page size, sorting and the live rating sliders
function mcAfter(root) {
  root.querySelectorAll('[data-grid]').forEach(g => {
    const body = g.querySelector('tbody'), search = g.querySelector('[data-search]'), size = g.querySelector('[data-size]');
    const filter = () => {
      let shown = 0, found = 0;
      const all = [...body.querySelectorAll('[data-row]')];
      all.forEach(r => { const hit = r.textContent.toLowerCase().includes(search.value.toLowerCase()); if (hit) found++; r.hidden = !hit || shown >= +size.value; if (!r.hidden) shown++; });
      body.querySelector('[data-none]').hidden = shown > 0;
      g.querySelector('[data-info]').textContent = `Showing ${shown ? 1 : 0} to ${shown} of ${found} entries`;
    };
    search.oninput = filter; size.onchange = filter; filter();
    g.querySelectorAll('[data-sort]').forEach((b, i) => b.onclick = () => {
      const dir = b.dataset.dir = b.dataset.dir === '1' ? '-1' : '1';
      const none = body.querySelector('[data-none]');
      [...body.querySelectorAll('[data-row]')].sort((x, y) => dir * x.cells[i + 1].textContent.localeCompare(y.cells[i + 1].textContent, undefined, { numeric: true })).forEach(r => body.insertBefore(r, none));
    });
  });
  root.querySelectorAll('[data-score]').forEach(r => r.oninput = () => {
    const other = mc[r.dataset.score === 'low' ? 'high' : 'low'];
    mc[r.dataset.score] = r.dataset.score === 'low' ? Math.min(+r.value, other) : Math.max(+r.value, other);
    r.value = mc[r.dataset.score];
    const bar = r.parentElement;
    bar.style.setProperty('--low', (mc.low / 30) * 100 + '%'); bar.style.setProperty('--high', (mc.high / 30) * 100 + '%');
    document.getElementById('legend').innerHTML = legend();
  });
}
