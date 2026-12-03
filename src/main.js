/* Boot: theme, shell, ambient particles, routes, and the offline service worker. */
import { start, route } from './app/router.js';
import { initShell } from './app/shell.js';
import { initAmbient } from './app/ambient.js';
import { store } from './app/store.js';

route('/', () => import('./views/home.js'));
route('/qr', () => import('./views/qr-studio.js'));
route('/qr/scan', () => import('./views/qr-scan.js'));
route('/qr/bulk', () => import('./views/qr-bulk.js'));
route('/barcode', () => import('./views/barcode-studio.js'));
route('/barcode/scan', () => import('./views/barcode-scan.js'));
route('/barcode/bulk', () => import('./views/barcode-bulk.js'));
route('/cipher', () => import('./views/cipher.js'));
route('/cipher/:tab', () => import('./views/cipher.js'));
route('/learn', () => import('./views/learn.js'));
route('/learn/:slug', () => import('./views/learn.js'));
route('/quiz', () => import('./views/quiz.js'));
route('/tools', () => import('./views/tools.js'));
route('/tools/:tool', () => import('./views/tools.js'));
route('/settings', () => import('./views/settings.js'));
route('/about', () => import('./views/about.js'));

initShell();
const ambient = initAmbient();
window.addEventListener('qrlab:settings', () => ambient.reseed());
start();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
  });
}
export { store };
