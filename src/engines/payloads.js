/* QR content builders. Validates what people type and returns the exact text to encode, or a clear reason why not. */
import { EngineError, encodeStrict as enc } from './common.js';

export class PayloadError extends EngineError {}

const SAFE_SCHEMES = ['http', 'https'];
const escWifi = (x) => x.replace(/([\\;,:"])/g, '\\$1');
const escVcard = (x) => x.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

function text(fields, key, required = false, label, max = 500) {
  const raw = fields && fields[key] != null ? fields[key] : '';
  const v = String(raw).trim();
  const name = label || key.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  if (required && !v) throw new PayloadError(`${name} is required.`);
  if (v.length > max) throw new PayloadError(`${name} is too long (${max} characters maximum).`);
  return v;
}

export function cleanUrl(value, label = 'Link') {
  const v0 = String(value == null ? '' : value).trim();
  if (!v0) throw new PayloadError(`${label} is required.`);
  if (/[\s\u0000-\u001f]/.test(v0)) {
    throw new PayloadError(`${label} must not contain spaces or control characters (encode them as %20).`);
  }
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(v0);
  if (scheme && !SAFE_SCHEMES.includes(scheme[1].toLowerCase()) && !/^[^/]+:\d+(\/|$)/.test(v0)) {
    throw new PayloadError(`${label}: only http:// and https:// addresses are allowed (not “${scheme[1]}:”).`);
  }
  let v = v0;
  if (!/^https?:\/\//i.test(v)) v = 'https://' + v.replace(/^\/+/, '');
  if (v.length > 2048) throw new PayloadError(`${label} is too long (2,048 characters maximum).`);
  let url;
  try {
    url = new URL(v);
  } catch (e) {
    throw new PayloadError(`${label} is not a valid web address.`);
  }
  if (!url.hostname || (!url.hostname.includes('.') && url.hostname !== 'localhost')) {
    throw new PayloadError(`${label} needs a valid domain name, e.g. example.com.`);
  }
  if (url.username || url.password) throw new PayloadError(`${label} must not contain a username or password (user:pass@host).`);
  return v;
}

function phone(v, label = 'Phone number') {
  const d = v.replace(/[\s().-]/g, '');
  if (!/^\+?\d{5,15}$/.test(d)) throw new PayloadError(`${label} must be 5–15 digits, optionally starting with + and the country code.`);
  return d;
}

function email(v, label = 'Email address') {
  if (!/^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(v)) throw new PayloadError(`${label} is not valid.`);
  return v;
}

function handle(fields, key, label, pattern, template, maxLen = 60) {
  const v = text(fields, key, true, label, 300);
  if (/^https?:\/\//i.test(v)) return cleanUrl(v, label);
  const bare = v.replace(/^@+/, '');
  if (!new RegExp('^(?:' + pattern + ')$').test(bare) || bare.length > maxLen) {
    throw new PayloadError(`${label} is not valid — use the username only, or paste the full link.`);
  }
  return template.replace('{}', enc(bare));
}

const SOCIAL = {
  x: ['X (Twitter)', '[A-Za-z0-9_]{1,15}', 'https://x.com/{}'],
  telegram: ['Telegram', '[A-Za-z0-9_]{5,32}', 'https://t.me/{}'],
  github: ['GitHub', '[A-Za-z0-9-]{1,39}', 'https://github.com/{}'],
  tiktok: ['TikTok', '[A-Za-z0-9._]{2,24}', 'https://tiktok.com/@{}'],
  snapchat: ['Snapchat', '[A-Za-z0-9._-]{3,15}', 'https://snapchat.com/add/{}'],
  pinterest: ['Pinterest', '[A-Za-z0-9_]{3,30}', 'https://pinterest.com/{}'],
  threads: ['Threads', '[A-Za-z0-9._]{1,30}', 'https://threads.net/@{}'],
  reddit: ['Reddit', '[A-Za-z0-9_-]{3,20}', 'https://reddit.com/user/{}'],
};

export const BUILDERS = {
  url: (f) => [cleanUrl(text(f, 'url', true, 'Website address', 2048), 'Website address'), []],
  text: (f) => [text(f, 'text', true, 'Text', 2000), []],
  wifi(f) {
    const ssid = text(f, 'ssid', true, 'Network name (SSID)', 32);
    const sec = f.security || 'WPA';
    if (!['WPA', 'WEP', 'nopass'].includes(sec)) throw new PayloadError('Security must be WPA/WPA2/WPA3, WEP or none.');
    const pw = text(f, 'password', false, 'Password', 63);
    if (sec !== 'nopass' && !pw) throw new PayloadError('Enter the Wi-Fi password, or choose “No password”.');
    if (sec === 'WPA' && pw.length < 8) throw new PayloadError('WPA passwords must be at least 8 characters.');
    const hidden = ['1', 'true', 'on', 'yes'].includes(String(f.hidden).toLowerCase()) ? 'H:true;' : '';
    const body = `WIFI:T:${sec};S:${escWifi(ssid)};` + (sec !== 'nopass' ? `P:${escWifi(pw)};` : '') + hidden + ';';
    return [body, ['Anyone who scans this code can join the network. Keep it away from public places if the password is private.']];
  },
  vcard(f) {
    const first = text(f, 'first_name', false, 'First name', 60);
    const last = text(f, 'last_name', false, 'Last name', 60);
    const org = text(f, 'organization', false, 'Organisation', 100);
    if (!(first || last || org)) throw new PayloadError('Enter at least a name or an organisation.');
    const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${escVcard(last)};${escVcard(first)};;;`, `FN:${escVcard((first + ' ' + last).trim() || org)}`];
    if (org) lines.push(`ORG:${escVcard(org)}`);
    const title = text(f, 'title', false, 'Job title', 100);
    if (title) lines.push(`TITLE:${escVcard(title)}`);
    if (text(f, 'phone')) lines.push(`TEL;TYPE=CELL:${phone(text(f, 'phone'))}`);
    if (text(f, 'work_phone')) lines.push(`TEL;TYPE=WORK:${phone(text(f, 'work_phone'), 'Work phone')}`);
    if (text(f, 'email')) lines.push(`EMAIL:${email(text(f, 'email'))}`);
    if (text(f, 'website')) lines.push(`URL:${cleanUrl(text(f, 'website'), 'Website')}`);
    const address = text(f, 'address', false, 'Address', 200);
    if (address) lines.push(`ADR:;;${escVcard(address)};;;;`);
    const note = text(f, 'note', false, 'Note', 300);
    if (note) lines.push(`NOTE:${escVcard(note)}`);
    lines.push('END:VCARD');
    return [lines.join('\n'), []];
  },
  email(f) {
    const to = email(text(f, 'to', true, 'Email address'));
    const q = [];
    const subject = text(f, 'subject', false, 'Subject', 200);
    const body = text(f, 'body', false, 'Message', 1000);
    if (subject) q.push('subject=' + enc(subject));
    if (body) q.push('body=' + enc(body));
    return ['mailto:' + to + (q.length ? '?' + q.join('&') : ''), []];
  },
  phone: (f) => ['tel:' + phone(text(f, 'phone', true, 'Phone number')), []],
  sms: (f) => ['SMSTO:' + phone(text(f, 'phone', true, 'Phone number')) + ':' + text(f, 'message', false, 'Message', 500), []],
  whatsapp(f) {
    const n = text(f, 'phone', true, 'WhatsApp number').replace(/\D/g, '');
    if (n.length < 7 || n.length > 15) throw new PayloadError('Use the full international number with country code, e.g. 919876543210.');
    const msg = text(f, 'message', false, 'Message', 500);
    return [`https://wa.me/${n}` + (msg ? '?text=' + enc(msg) : ''), []];
  },
  instagram: (f) => [handle(f, 'username', 'Instagram username', '[A-Za-z0-9._]{1,30}', 'https://instagram.com/{}'), []],
  facebook: (f) => [handle(f, 'page', 'Facebook page', '[A-Za-z0-9.\\-]{5,50}', 'https://facebook.com/{}'), []],
  linkedin(f) {
    const tpl = f.kind === 'company' ? 'https://linkedin.com/company/{}' : 'https://linkedin.com/in/{}';
    return [handle(f, 'handle', 'LinkedIn profile', '[A-Za-z0-9\\-_%]{3,100}', tpl, 100), []];
  },
  youtube(f) {
    const v = text(f, 'link', true, 'YouTube link or handle', 300);
    if (/^https?:\/\//i.test(v) || /youtube\.com|youtu\.be/i.test(v)) {
      const u = cleanUrl(v, 'YouTube link');
      if (!/(^|\.)(youtube\.com|youtu\.be)$/i.test(new URL(u).hostname)) throw new PayloadError('That link is not a YouTube address (youtube.com or youtu.be).');
      return [u, []];
    }
    const h = v.startsWith('@') ? v : '@' + v;
    if (!/^@[A-Za-z0-9._-]{3,30}$/.test(h)) throw new PayloadError('Enter a channel handle like @mychannel, or paste a YouTube link.');
    return ['https://youtube.com/' + h, []];
  },
  social(f) {
    const net = f.network || 'x';
    if (!SOCIAL[net]) throw new PayloadError('Choose a social network.');
    const [label, pat, tpl] = SOCIAL[net];
    return [handle(f, 'handle', label + ' username', pat, tpl), []];
  },
  upi(f) {
    const vpa = text(f, 'vpa', true, 'UPI ID', 100);
    if (!/^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9]{1,63}$/.test(vpa)) throw new PayloadError('The UPI ID should look like name@bank.');
    const name = text(f, 'name', true, 'Payee name', 60);
    const parts = [`pa=${enc(vpa).replace(/%40/g, '@')}`, `pn=${enc(name)}`];
    const amt = text(f, 'amount');
    if (amt) {
      if (!/^\d{1,9}(\.\d{1,2})?$/.test(amt) || Number(amt) <= 0) throw new PayloadError('Amount must be a positive number with at most 2 decimals.');
      parts.push(`am=${amt}`);
    }
    parts.push('cu=INR');
    const note = text(f, 'note', false, 'Note', 80);
    if (note) parts.push('tn=' + enc(note));
    return ['upi://pay?' + parts.join('&'), ['Check the payee name and UPI ID carefully. Payments to the wrong ID usually cannot be reversed.']];
  },
  maps(f) {
    const q = text(f, 'query', true, 'Location', 300);
    const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(q);
    let query = q;
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) throw new PayloadError('Latitude must be −90…90 and longitude −180…180.');
      query = `${m[1]},${m[2]}`;
    }
    return ['https://www.google.com/maps/search/?api=1&query=' + enc(query).replace(/%2C/g, ','), []];
  },
  event(f) {
    const title = text(f, 'title', true, 'Event title', 150);
    const parse = (v, label) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);
      if (!m) throw new PayloadError(`${label} must be a date and time.`);
      const [y, mo, d, h, mi] = m.slice(1).map(Number);
      const check = new Date(Date.UTC(y, mo - 1, d, h, mi));
      if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59) {
        throw new PayloadError(`${label} is not a real date and time.`);
      }
      return { key: `${m[1]}${m[2]}${m[3]}T${m[4]}${m[5]}00`, ms: check.getTime() };
    };
    const start = parse(text(f, 'start', true, 'Start'), 'Start');
    const end = parse(text(f, 'end', true, 'End'), 'End');
    if (end.ms < start.ms) throw new PayloadError('The event cannot end before it starts.');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', `SUMMARY:${escVcard(title)}`, `DTSTART:${start.key}`, `DTEND:${end.key}`];
    const loc = text(f, 'location', false, 'Location', 200);
    if (loc) lines.push(`LOCATION:${escVcard(loc)}`);
    const desc = text(f, 'description', false, 'Description', 500);
    if (desc) lines.push(`DESCRIPTION:${escVcard(desc)}`);
    lines.push('END:VEVENT', 'END:VCALENDAR');
    return [lines.join('\n'), ['Times are saved without a time zone, so they appear as local time on the phone that scans the code.']];
  },
  pdf: (f) => mediaLink(f, 'PDF', ['.pdf']),
  image: (f) => mediaLink(f, 'image', ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg']),
  video: (f) => mediaLink(f, 'video', null),
  app(f) {
    const ios = text(f, 'ios', false, 'App Store link', 500);
    const android = text(f, 'android', false, 'Google Play link', 500);
    if (!(ios || android)) throw new PayloadError('Add an App Store link, a Google Play link, or both.');
    if (ios) {
      const host = new URL(cleanUrl(ios, 'App Store link')).hostname;
      if (host !== 'apps.apple.com' && host !== 'itunes.apple.com') throw new PayloadError('The App Store link should be on apps.apple.com.');
    }
    if (android && new URL(cleanUrl(android, 'Google Play link')).hostname !== 'play.google.com') {
      throw new PayloadError('The Google Play link should be on play.google.com.');
    }
    if (ios && android) return [cleanUrl(ios), ['Dynamic codes choose the store by phone. A static code sends every phone to the App Store.']];
    return [cleanUrl(ios || android), []];
  },
  multilink(f) {
    let links = f.links;
    if (typeof links === 'string') {
      links = links.split(/\r?\n/).filter((ln) => ln.includes('|')).map((ln) => {
        const i = ln.indexOf('|');
        return { label: ln.slice(0, i).trim(), url: ln.slice(i + 1).trim() };
      });
    }
    if (!Array.isArray(links) || !links.length) throw new PayloadError('Add at least one link in the form “Label | https://…”, one per line.');
    if (links.length > 12) throw new PayloadError('A multi-link code can hold up to 12 links.');
    const out = links.map((item, i) => {
      const label = String((item && item.label) || '').trim().slice(0, 60);
      if (!label) throw new PayloadError(`Link ${i + 1} needs a label.`);
      return { label, url: cleanUrl(String((item && item.url) || ''), `Link ${i + 1}`) };
    });
    const title = text(f, 'title', false, 'Page title', 80);
    return [JSON.stringify({ title, links: out }), ['Multi-link codes hold their links inside the code, so they work offline.']];
  },
};

function mediaLink(f, kind, exts) {
  const u = cleanUrl(text(f, 'url', true, 'Link', 2048), 'Link');
  const notes = [];
  const path = new URL(u).pathname.toLowerCase();
  const last = path.split('/').pop() || '';
  if (exts && last.includes('.') && !exts.some((e) => path.endsWith(e))) {
    notes.push(`This link does not end in ${exts.join('/')}. Make sure it really opens a ${kind}.`);
  }
  return [u, notes];
}

const fld = (name, label, kind = 'text', placeholder = '', required = false, options = null) => ({ name, label, kind, placeholder, required, options });

export const QR_TYPES = [
  { id: 'url', label: 'Website', group: 'Web', icon: 'link', fields: [fld('url', 'Website address', 'text', 'https://example.com', true)] },
  { id: 'text', label: 'Plain text', group: 'Basic', icon: 'file-text', fields: [fld('text', 'Text', 'textarea', 'Any text…', true)] },
  { id: 'wifi', label: 'Wi-Fi', group: 'Basic', icon: 'settings', fields: [fld('ssid', 'Network name (SSID)', 'text', '', true), fld('password', 'Password'), fld('security', 'Security', 'select', '', false, [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP'], ['nopass', 'No password']]), fld('hidden', 'Hidden network', 'checkbox')] },
  { id: 'vcard', label: 'Contact card', group: 'Basic', icon: 'user', fields: [fld('first_name', 'First name'), fld('last_name', 'Last name'), fld('organization', 'Organisation'), fld('title', 'Job title'), fld('phone', 'Mobile'), fld('work_phone', 'Work phone'), fld('email', 'Email'), fld('website', 'Website'), fld('address', 'Address'), fld('note', 'Note')] },
  { id: 'email', label: 'Email', group: 'Basic', icon: 'mail', fields: [fld('to', 'To', 'text', 'name@example.com', true), fld('subject', 'Subject'), fld('body', 'Message', 'textarea')] },
  { id: 'phone', label: 'Phone call', group: 'Basic', icon: 'phone', fields: [fld('phone', 'Phone number', 'text', '+91 98765 43210', true)] },
  { id: 'sms', label: 'SMS', group: 'Basic', icon: 'message', fields: [fld('phone', 'Phone number', 'text', '+91 98765 43210', true), fld('message', 'Message', 'textarea')] },
  { id: 'event', label: 'Calendar event', group: 'Basic', icon: 'clock', fields: [fld('title', 'Event title', 'text', '', true), fld('start', 'Starts', 'datetime', '', true), fld('end', 'Ends', 'datetime', '', true), fld('location', 'Location'), fld('description', 'Description', 'textarea')] },
  { id: 'whatsapp', label: 'WhatsApp', group: 'Social', icon: 'message', fields: [fld('phone', 'Number with country code', 'text', '919876543210', true), fld('message', 'Pre-filled message', 'textarea')] },
  { id: 'instagram', label: 'Instagram', group: 'Social', icon: 'sparkles', fields: [fld('username', 'Username or link', 'text', '@yourname', true)] },
  { id: 'facebook', label: 'Facebook', group: 'Social', icon: 'sparkles', fields: [fld('page', 'Page name or link', 'text', 'yourpage', true)] },
  { id: 'youtube', label: 'YouTube', group: 'Social', icon: 'sparkles', fields: [fld('link', 'Channel handle or video link', 'text', '@yourchannel', true)] },
  { id: 'linkedin', label: 'LinkedIn', group: 'Social', icon: 'sparkles', fields: [fld('kind', 'Type', 'select', '', false, [['in', 'Person'], ['company', 'Company']]), fld('handle', 'Profile name or link', 'text', 'your-name', true)] },
  { id: 'social', label: 'Other network', group: 'Social', icon: 'sparkles', fields: [fld('network', 'Network', 'select', '', false, Object.keys(SOCIAL).map((k) => [k, SOCIAL[k][0]])), fld('handle', 'Username or link', 'text', '@yourname', true)] },
  { id: 'upi', label: 'UPI payment', group: 'Payments', icon: 'shield-check', fields: [fld('vpa', 'UPI ID', 'text', 'name@okbank', true), fld('name', 'Payee name', 'text', '', true), fld('amount', 'Amount (₹, optional)'), fld('note', 'Note (optional)')] },
  { id: 'maps', label: 'Map location', group: 'Web', icon: 'scan', fields: [fld('query', 'Address, place or latitude,longitude', 'text', '9.9252, 78.1198', true)] },
  { id: 'pdf', label: 'PDF link', group: 'Web', icon: 'file-text', fields: [fld('url', 'Link to the PDF', 'text', 'https://example.com/menu.pdf', true)] },
  { id: 'image', label: 'Image link', group: 'Web', icon: 'palette', fields: [fld('url', 'Link to the image', 'text', 'https://example.com/photo.jpg', true)] },
  { id: 'video', label: 'Video link', group: 'Web', icon: 'gamepad-2', fields: [fld('url', 'Link to the video', 'text', 'https://example.com/video', true)] },
  { id: 'app', label: 'App download', group: 'Web', icon: 'rocket', fields: [fld('ios', 'App Store link', 'text', 'https://apps.apple.com/…'), fld('android', 'Google Play link', 'text', 'https://play.google.com/store/apps/details?id=…')] },
  { id: 'multilink', label: 'Multi-link page', group: 'Web', icon: 'list-tree', fields: [fld('title', 'Page title', 'text', 'My links'), fld('links', 'Links (Label | https://… one per line)', 'textarea', 'Website | https://example.com', true)] },
];

export const MAX_BYTES = 2900;

/** Build the text to encode for a QR type. Never throws: returns { ok, payload, notes, bytes, error }. */
export function buildPayload(type, fields = {}) {
  const builder = BUILDERS[type];
  if (!builder) return { ok: false, error: 'Choose a content type.', payload: '', notes: [], bytes: 0 };
  try {
    const [payload, notes] = builder(fields || {});
    const bytes = new TextEncoder().encode(payload).length;
    if (bytes > MAX_BYTES) {
      return { ok: false, error: `That content is too large for a QR code (${bytes} bytes; the limit is about ${MAX_BYTES}).`, payload: '', notes: [], bytes };
    }
    const extra = bytes > 1200 ? [`Large content (${bytes} bytes): the code will be dense. Print it larger, or use a shorter link.`] : [];
    return { ok: true, type, payload, notes: [...notes, ...extra], bytes, error: '' };
  } catch (e) {
    if (e instanceof PayloadError) return { ok: false, error: e.message, payload: '', notes: [], bytes: 0 };
    throw e;
  }
}

export function typeById(id) {
  return QR_TYPES.find((t) => t.id === id) || null;
}
