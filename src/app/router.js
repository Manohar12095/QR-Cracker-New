/* Hash router. Each route maps to a view module with a title and a mount(el, ctx) function that may return a cleanup. */
const routes = [];
let token = 0;
let cleanup = null;

function compile(pattern) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
  return { re, keys };
}

export function route(pattern, load) {
  routes.push({ pattern, ...compile(pattern), load });
}

export function current() {
  return parseHash(location.hash);
}

export function parseHash(hash) {
  const raw = (hash || '').replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  return { path: path.startsWith('/') ? path : '/' + path, query };
}

export function go(path) {
  if (location.hash === '#' + path) render();
  else location.hash = path;
}

async function render() {
  const mine = ++token;
  const { path, query } = parseHash(location.hash);
  // A hash change is a navigation: each page opens at its top, not at the
  // previous page's scroll offset.
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  let match = null;
  for (const r of routes) {
    const m = r.re.exec(path);
    if (m) {
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      match = { route: r, params };
      break;
    }
  }
  const oldView = document.getElementById('view');
  if (typeof cleanup === 'function') {
    try { cleanup(); } catch (e) { /* a view's cleanup must not stop navigation */ }
  }
  cleanup = null;
  // Swap in a fresh container instead of emptying the old one. Any debounced
  // timer or in-flight task left over from the previous view keeps a detached
  // subtree it can still write to, so it cannot throw on missing nodes.
  const view = oldView.cloneNode(false);
  oldView.replaceWith(view);
  view.innerHTML = '<p class="muted" style="padding:40px 0;text-align:center">Loading…</p>';
  if (!match) {
    view.innerHTML = '';
    const { notFound } = await import('../views/notfound.js');
    notFound.mount(view, { path, go });
    document.title = 'Not found · QR Cracker';
    return;
  }
  let mod;
  try {
    mod = await match.route.load();
  } catch (e) {
    if (mine !== token) return;
    view.innerHTML = `<div class="panel"><h2>This page could not load</h2><p class="muted">${String(e.message || e)}</p></div>`;
    return;
  }
  if (mine !== token) return;
  view.innerHTML = '';
  let ret;
  try {
    ret = await mod.default.mount(view, { params: match.params, query, go, path });
  } catch (e) {
    if (mine !== token) return;
    const box = document.createElement('section');
    box.className = 'panel';
    box.innerHTML = '<h2>This page could not load</h2>';
    const msg = document.createElement('p');
    msg.className = 'muted';
    msg.textContent = (e && e.message) || 'An unexpected error stopped this page.';
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'Reload the page. Browser cryptography needs HTTPS or localhost.';
    box.append(msg, hint);
    view.innerHTML = '';
    view.append(box);
    return;
  }
  if (mine !== token) {
    if (typeof ret === 'function') ret();
    return;
  }
  cleanup = typeof ret === 'function' ? ret : null;
  document.title = `${mod.default.title} · QR Cracker`;
  window.dispatchEvent(new CustomEvent('qrlab:route', { detail: { path } }));
  view.focus({ preventScroll: true });
}

export function start() {
  window.addEventListener('hashchange', render);
  if (!location.hash) location.hash = '#/';
  render();
}

export const routeTable = routes;
