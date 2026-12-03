/* About: what is stored, where, what is not, and the libraries behind the app. */
import { icon } from '../app/ui.js';

export default {
  title: 'About and privacy',
  mount(el) {
    el.innerHTML = `
      <div class="module-head"><span class="icon-badge">${icon('shield')}</span><div><h1>About and privacy</h1><p>IN NET QR Cracker Lab 4.0 is a public, client-side web app.</p></div></div>
      <div class="prose stack">
        <section class="panel">
          <h2>What this app does not do</h2>
          <ul>
            <li><strong>No accounts.</strong> There is no sign-in and no sign-up, so nobody has a profile here.</li>
            <li><strong>No database.</strong> The app has no server-side storage. Your history, progress and settings stay in this browser.</li>
            <li><strong>No tracking.</strong> There are no analytics, advertising identifiers, or third-party trackers.</li>
            <li><strong>No uploads.</strong> Images you scan and text you encode are processed on this device. They are not sent to a server.</li>
          </ul>
        </section>
        <section class="panel">
          <h2>What is stored, and where</h2>
          <p>Everything the app remembers is kept in this browser's local storage, under one key, <code>qrlab:v4</code>. It holds your theme and motion choices, the optional on-device history of codes you made or read, lesson progress, quiz results, and the products you saved in the barcode studio.</p>
          <p>You can download all of it as a JSON file, delete the history, or erase everything from Settings. Clearing the browser's site data does the same.</p>
        </section>
        <section class="panel">
          <h2>How the checks work</h2>
          <ul>
            <li><strong>Test scans</strong> decode the finished image with a real decoder and compare it with what you entered. A pass means this decoder read the code correctly; phones can still differ, so test with your own phone before printing.</li>
            <li><strong>The link inspector</strong> looks at the address as text. It never opens or fetches it. “Low apparent risk” means no warning signs were found. It does not mean the site is safe.</li>
            <li><strong>The pattern detector</strong> ranks likely encodings and ciphers. Its results are hints, not proof.</li>
          </ul>
        </section>
        <section class="panel">
          <h2>Credits and licences</h2>
          <div class="about-brand">
            <img class="about-logo" src="assets/icons/logo.png" alt="IN NET CREATIONS" width="240" height="240">
            <p><strong>Powered by IN NET CREATIONS</strong><br>Created by <strong>Manohar_S</strong></p>
          </div>
          <p>Created by Manohar_S, as credited in the original repository. The app is built with plain HTML, CSS and JavaScript modules. Third-party libraries, all used under their own licences:</p>
          <ul>
            <li><strong>Three.js</strong> (MIT): 3D scenes.</li>
            <li><strong>qr-code-styling</strong> (MIT): styled QR codes.</li>
            <li><strong>qrcode-generator</strong> (MIT): QR matrices for the hero.</li>
            <li><strong>jsQR</strong> (Apache-2.0): reading QR codes.</li>
            <li><strong>ZXing for JavaScript</strong> (Apache-2.0): reading barcodes.</li>
            <li><strong>bwip-js</strong> (MIT): rendering barcodes.</li>
            <li><strong>noble-hashes and noble-ciphers</strong> (MIT): SHA-3, Argon2id and ChaCha20-Poly1305.</li>
            <li><strong>JSZip</strong> (MIT or GPL-3.0): ZIP downloads.</li>
            <li><strong>Syne, Space Grotesk, JetBrains Mono</strong> (SIL Open Font License): typefaces, self-hosted.</li>
            <li><strong>Lucide</strong> (ISC) icons, adapted for this interface.</li>
          </ul>
          <p class="legal-note">The privacy statement above describes how this software is built. Before it is offered to the public under your own domain, have the wording reviewed.</p>
        </section>
        <section class="panel">
          <h2>Keyboard</h2>
          <p><span class="kbd">Ctrl</span> + <span class="kbd">K</span> (or <span class="kbd">/</span>) searches everything. In the quiz, press <span class="kbd">1</span> to <span class="kbd">4</span> to answer.</p>
        </section>
      </div>`;
  },
};
