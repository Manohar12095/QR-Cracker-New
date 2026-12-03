/* QR and link security inspector. Offline heuristics only: nothing is opened, fetched or sent anywhere. */
import { EngineError } from './common.js';

export const NEVER_OPENED = 'Nothing was opened or fetched while inspecting this.';

const SHORTENERS = new Set(['bit.ly', 't.co', 'tinyurl.com', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'rebrand.ly', 'cutt.ly', 'shorturl.at', 't.ly', 'rb.gy', 'tiny.cc', 'lnkd.in', 'bl.ink', 's.id', 'v.gd', 'qrco.de', 'qr.link', '1url.com', 'han.gl', 'shorturl.asia']);
const RISKY_TLDS = new Set(['zip', 'mov', 'top', 'xyz', 'click', 'link', 'gq', 'tk', 'ml', 'cf', 'ga', 'work', 'country', 'kim', 'loan', 'icu', 'buzz', 'cfd', 'sbs', 'rest', 'monster', 'men', 'party']);
const TWO_PART_TLDS = new Set(['co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'co.in', 'net.in', 'org.in', 'gov.in', 'ac.in', 'com.au', 'co.nz', 'co.jp', 'com.br', 'co.za', 'com.sg']);
const BRANDS = {
  google: ['google.com', 'google.co.in', 'goo.gl', 'gstatic.com', 'googleapis.com', 'youtube.com', 'gmail.com'],
  microsoft: ['microsoft.com', 'live.com', 'office.com', 'outlook.com', 'microsoftonline.com', 'bing.com'],
  apple: ['apple.com', 'icloud.com'],
  amazon: ['amazon.com', 'amazon.in', 'amazon.co.uk', 'amzn.to', 'amazonaws.com'],
  paypal: ['paypal.com'],
  facebook: ['facebook.com', 'fb.com', 'fb.me'],
  instagram: ['instagram.com'],
  whatsapp: ['whatsapp.com', 'wa.me'],
  netflix: ['netflix.com'],
  linkedin: ['linkedin.com', 'lnkd.in'],
  github: ['github.com', 'githubusercontent.com'],
  dropbox: ['dropbox.com'],
  paytm: ['paytm.com'],
  phonepe: ['phonepe.com'],
  flipkart: ['flipkart.com'],
  irctc: ['irctc.co.in'],
  sbi: ['sbi.co.in', 'onlinesbi.sbi'],
  hdfcbank: ['hdfcbank.com'],
  icicibank: ['icicibank.com'],
  axisbank: ['axisbank.com'],
  twitter: ['twitter.com', 'x.com', 't.co'],
  telegram: ['telegram.org', 't.me'],
  zoom: ['zoom.us'],
  spotify: ['spotify.com'],
};
const CRED_WORDS = /(login|log-in|signin|sign-in|verify|verification|update|secure|account|password|wallet|otp|kyc|suspend|unlock|confirm|bonus|prize|reward|claim)/i;
const REDIRECT_KEYS = ['url', 'redirect', 'redirect_uri', 'next', 'continue', 'dest', 'destination', 'return', 'target', 'goto'];
const LEVEL_TEXT = { high: 'High risk', caution: 'Caution', low: 'Low apparent risk', unknown: 'Unable to determine' };

function levenshtein(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    for (let j = 1; j <= b.length; j += 1) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function deleet(s) {
  return s.replace(/[01345$@]/g, (c) => ({ 0: 'o', 1: 'l', 3: 'e', 4: 'a', 5: 's', $: 's', '@': 'a' })[c]);
}

export function registrable(host) {
  const parts = host.toLowerCase().replace(/\.$/, '').split('.');
  if (parts.length >= 3 && TWO_PART_TLDS.has(parts.slice(-2).join('.'))) return parts.slice(-3).join('.');
  return parts.length >= 2 ? parts.slice(-2).join('.') : host.toLowerCase();
}

const finding = (level, text) => ({ level, text });

export function inspectUrl(raw) {
  const findings = [];
  let u;
  try {
    u = new URL(raw);
  } catch (e) {
    return { findings: [finding('high', 'The link has no readable host name.')], info: {} };
  }
  const host = u.hostname.toLowerCase();
  const reg = registrable(host || 'none');
  const info = { scheme: u.protocol.replace(':', ''), host, registrable: reg, path: u.pathname || '/', hasQuery: u.search.length > 1 };
  if (!host) return { findings: [finding('high', 'The link has no readable host name.')], info };
  if (u.username || u.password) {
    findings.push(finding('high', 'The address has an “@” before the host name, a trick used to make a link look like it goes somewhere else.'));
  }
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[');
  if (isIp) findings.push(finding('high', 'The link points to a raw IP address instead of a domain name. Legitimate services almost never do this.'));
  if (u.protocol === 'http:') findings.push(finding('caution', 'The link uses plain http://, so the page is not encrypted and could be altered on the way.'));
  else if (u.protocol === 'https:') findings.push(finding('info', 'Uses HTTPS. That only means the connection is encrypted; it says nothing about whether the site is trustworthy.'));
  if (SHORTENERS.has(reg) || SHORTENERS.has(host)) {
    findings.push(finding('caution', `${reg} is a link shortener, so the real destination is hidden. This tool never opens links, so it cannot reveal where it goes.`));
  }
  if (!isIp) {
    if (host.includes('xn--')) findings.push(finding('high', 'The domain uses international (punycode) characters, which attackers use to imitate well-known sites with look-alike letters.'));
    const tld = host.split('.').pop();
    if (RISKY_TLDS.has(tld)) findings.push(finding('caution', `“.${tld}” is a top-level domain often abused for scams and throw-away sites.`));
    if (host.split('.').length - 1 >= 4) findings.push(finding('caution', 'The address has many sub-domains, which can bury the real domain name.'));
    if ((host.match(/-/g) || []).length >= 3) findings.push(finding('caution', 'The domain name contains several hyphens, which is common in imitation sites.'));
    const label = reg.split('.')[0];
    const flat = deleet(host.replace(/[-.]/g, ''));
    let brandHit = false;
    for (const legit of Object.values(BRANDS)) {
      if (legit.includes(reg) || legit.includes(host)) brandHit = true;
    }
    if (!brandHit) {
      for (const [brand, legit] of Object.entries(BRANDS)) {
        if (flat.includes(brand) || deleet(label).includes(brand)) {
          findings.push(finding('high', `The address mentions “${brand}”, but its real domain is ${reg}, which is not an official ${brand} domain.`));
          break;
        }
      }
      let nearCopy = false;
      for (const legit of Object.values(BRANDS)) {
        for (const d of legit) {
          const dl = d.split('.')[0];
          if (dl.length < 5 || label === dl) continue;
          const dist = levenshtein(deleet(label), dl);
          if (dist > 0 && dist <= (dl.length < 8 ? 1 : 2)) {
            findings.push(finding('high', `“${label}” is a near-copy of “${dl}”, a typical look-alike (typosquatting) domain.`));
            nearCopy = true;
            break;
          }
        }
        if (nearCopy) break;
      }
      if (CRED_WORDS.test(decodeURIComponent(u.pathname + u.search))) {
        findings.push(finding('caution', 'The page appears to ask you to log in, verify or claim something. Go to the service’s official app or website yourself instead of using this link.'));
      }
    }
  }
  if (raw.length > 200) findings.push(finding('caution', 'The link is unusually long, which can hide the real destination.'));
  if ((raw.match(/%[0-9A-Fa-f]{2}/g) || []).length > 8) findings.push(finding('caution', 'The link is full of percent-encoded characters, which are sometimes used to disguise its contents.'));
  for (const key of REDIRECT_KEYS) {
    const v = u.searchParams.get(key);
    if (v && /^https?:\/\//i.test(v)) {
      findings.push(finding('caution', `The link passes another address in “${key}=”, which can bounce you on to a different site.`));
      break;
    }
  }
  return { findings, info };
}

function riskOf(findings) {
  const levels = new Set(findings.map((f) => f.level));
  if (levels.has('high')) return 'high';
  if (levels.has('caution')) return 'caution';
  return 'low';
}

const SUMMARY = {
  high: 'Strong warning signs found. Do not open this link or enter any details.',
  caution: 'Some warning signs found. Check the address carefully, and never enter passwords or payment details from a link you did not expect.',
  low: 'No common warning signs in the address itself. That is not a guarantee: only open links from sources you trust.',
};

/** Inspect a decoded QR or barcode payload. Returns a complete, displayable verdict. */
export function inspect(payload) {
  const t = String(payload == null ? '' : payload).trim();
  const base = { neverOpened: NEVER_OPENED };
  if (!t) return { ...base, kind: 'empty', risk: 'unknown', riskLabel: LEVEL_TEXT.unknown, summary: 'There is nothing to inspect.', findings: [], info: {} };
  const lower = t.toLowerCase();
  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(lower);
  const s = scheme ? scheme[1] : '';
  const looksLikeDomain = !scheme && /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/.test(lower);
  if (/^https?:\/\//.test(lower) || looksLikeDomain) {
    const url = /^https?:\/\//.test(lower) ? t : 'https://' + t;
    const { findings, info } = inspectUrl(url);
    const risk = riskOf(findings);
    return { ...base, kind: 'url', risk, riskLabel: LEVEL_TEXT[risk], summary: SUMMARY[risk], findings, info };
  }
  if (['javascript', 'data', 'vbscript', 'file', 'blob'].includes(s)) {
    return { ...base, kind: 'script', risk: 'high', riskLabel: LEVEL_TEXT.high, summary: 'Dangerous content type. Do not open it.', findings: [finding('high', `“${s}:” content can run code or read local data when opened. Legitimate codes do not use it.`)], info: {} };
  }
  if (['intent', 'market', 'itms-services', 'itms-apps'].includes(s)) {
    return { ...base, kind: 'app', risk: 'caution', riskLabel: LEVEL_TEXT.caution, summary: 'It tries to open or install an app.', findings: [finding('caution', 'This opens an app or installs software directly. Make sure you expect that.')], info: {} };
  }
  if (s === 'upi') {
    const get = (k) => {
      const m = new RegExp('[?&]' + k + '=([^&]+)').exec(t);
      return m ? decodeURIComponent(m[1]) : '';
    };
    const info = { payeeId: get('pa'), payeeName: get('pn'), amount: get('am') };
    return { ...base, kind: 'payment', risk: 'caution', riskLabel: LEVEL_TEXT.caution, summary: 'A payment request. Check the payee on your payment app before approving.', findings: [finding('caution', 'Check the payee name and UPI ID before you pay, and never approve a request to receive money.')], info };
  }
  if (['mailto', 'tel', 'sms', 'smsto'].includes(s)) {
    return { ...base, kind: 'contact', risk: 'low', riskLabel: LEVEL_TEXT.low, summary: 'A contact action. Nothing is sent until you confirm it.', findings: [finding('info', `Opens your ${s === 'mailto' ? 'e-mail' : 'phone or messaging'} app with a pre-filled action. Review it before sending.`)], info: {} };
  }
  if (lower.startsWith('wifi:')) {
    return { ...base, kind: 'wifi', risk: 'caution', riskLabel: LEVEL_TEXT.caution, summary: 'A Wi-Fi login. Only join networks you trust.', findings: [finding('caution', 'Joining an unknown Wi-Fi network can expose your traffic. Only connect to networks you recognise.')], info: {} };
  }
  if (t.startsWith('BEGIN:VCARD') || t.startsWith('BEGIN:VCALENDAR') || s === 'geo') {
    return { ...base, kind: 'data', risk: 'low', riskLabel: LEVEL_TEXT.low, summary: 'Data only. No link is involved.', findings: [finding('info', 'Contact, calendar or location data. It does not open a website.')], info: {} };
  }
  return { ...base, kind: 'text', risk: 'unknown', riskLabel: LEVEL_TEXT.unknown, summary: 'Not a link, so there is no address to assess.', findings: [finding('info', 'This is plain text rather than a link.')], info: {} };
}

export function assertInspectable(value) {
  if (typeof value !== 'string') throw new EngineError('Only text can be inspected.');
  return value;
}
