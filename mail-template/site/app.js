// Small renderer for the screens: {{values}}, <sc-for>, <sc-if> and click handlers.
class DCLogic {
  constructor(props) { this.props = props; this.state = {}; }
  setState(patch) {
    Object.assign(this.state, patch);
    if ('dark' in patch) localStorage.setItem('kc-dark', patch.dark ? '1' : '0');
    this.render();
  }
}

function startScreen(Component, defaults) {
  const params = new URLSearchParams(location.search);
  const props = Object.assign({}, defaults);
  if (params.has('folder')) props.folder = params.get('folder');
  if (params.has('task')) props.task = true;
  const stored = localStorage.getItem('kc-dark');
  if (stored !== null) props.dark = stored === '1';

  const template = document.getElementById('screen');
  const root = document.getElementById('root');
  const HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g;
  const ONE = /^\{\{\s*([\w.$]+)\s*\}\}$/;
  const get = (scope, path) => {
    if (path === 'true') return true;
    if (path === 'false') return false;
    return path.split('.').reduce((o, k) => (o == null ? o : o[k]), scope);
  };
  const fill = (text, scope) => text.replace(HOLE, (_, p) => get(scope, p) ?? '');

  function build(node, scope, parent) {
    if (node.nodeType === Node.TEXT_NODE) { parent.append(fill(node.nodeValue, scope)); return; }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.localName;
    const children = (s, into) => node.childNodes.forEach(c => build(c, s, into));
    if (tag === 'sc-if') {
      if (get(scope, node.getAttribute('value').match(ONE)[1])) children(scope, parent);
      return;
    }
    if (tag === 'sc-for') {
      const list = get(scope, node.getAttribute('list').match(ONE)[1]) || [];
      for (const item of list) children(Object.assign({}, scope, { [node.getAttribute('as')]: item }), parent);
      return;
    }
    const el = document.createElementNS(node.namespaceURI, tag);
    for (const { name, value } of node.attributes) {
      const one = value.match(ONE);
      if (name.startsWith('on')) { if (one) el[name] = get(scope, one[1]); }
      else if (name === 'data-html') el.innerHTML = get(scope, one[1]) || '';
      else el.setAttribute(name, fill(value, scope));
    }
    if (!node.hasAttribute('data-html')) children(scope, el);
    parent.append(el);
  }

  const screen = new Component(props);
  screen.render = () => {
    // keep what the user typed, the focus and the list position across re-renders
    const keyOf = f => f.getAttribute('aria-label') || f.getAttribute('placeholder') || f.closest('label')?.textContent || f.id;
    const typed = new Map([...root.querySelectorAll('input, select')].map(f => [keyOf(f), [f.value, f.checked]]));
    const focus = document.activeElement && root.contains(document.activeElement) ? keyOf(document.activeElement) : null;
    const scroll = [...root.querySelectorAll('[style*="overflow: auto"]')].map(e => e.scrollTop);
    const vals = screen.renderVals();
    const out = document.createDocumentFragment();
    template.content.childNodes.forEach(n => build(n, vals, out));
    root.replaceChildren(out);
    root.querySelectorAll('input, select').forEach(f => {
      const k = keyOf(f), old = typed.get(k);
      if (old) { f.value = old[0]; f.checked = old[1]; }
      if (k === focus && f.matches('input')) { f.focus(); if (f.type === 'text' || f.type === 'search') f.setSelectionRange(f.value.length, f.value.length); }
    });
    root.querySelectorAll('[style*="overflow: auto"]').forEach((e, i) => { e.scrollTop = scroll[i] || 0; });
    root.querySelectorAll('form').forEach(f => f.addEventListener('submit', e => e.preventDefault()));
    if (vals.t) {
      document.body.style.background = vals.t.bg;
      for (const [k, v] of Object.entries(vals.t)) document.documentElement.style.setProperty('--' + k, v);
    }
    if (screen.afterRender) screen.afterRender(root);
  };
  window.kcScreen = screen;
  screen.render();
  if (screen.componentDidMount) screen.componentDidMount();
}
