/* Lazy loading: each heavy library is fetched only by the views that need it, and only once. */
const scripts = new Map();
let threeModule = null;

export function loadScript(src) {
  if (scripts.has(src)) return scripts.get(src);
  const p = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scripts.delete(src);
      reject(new Error(`Could not load ${src.split('/').pop()}. Check your connection and try again.`));
    };
    document.head.append(s);
  });
  scripts.set(src, p);
  return p;
}

export function loadThree() {
  if (!threeModule) threeModule = import('../../vendor/three.module.min.js');
  return threeModule;
}

export async function ensure(...srcs) {
  for (const s of srcs) await loadScript(s);
}
