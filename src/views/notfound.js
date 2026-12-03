/* Shown for unknown addresses. */
import { icon } from '../app/ui.js';

export const notFound = {
  title: 'Page not found',
  mount(el, { go }) {
    el.innerHTML = `<section class="empty-state panel"><h1>That page does not exist</h1><p class="muted">The link may be old. Go back to the home page or search for what you need.</p><div class="row" style="justify-content:center"><button class="btn primary" data-go="/">${icon('house')}Home</button><button class="btn" data-go="/tools">${icon('sliders')}Tools</button></div></section>`;
    el.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
  },
};
