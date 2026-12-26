import { S } from './storage.js?v=a4165e6920a9b724de48b09867610e221d87ee41';

// Cache resolved CSS colors outside the animation loop.
export const palette = {};
const colors = ['roll','strike','ivory','ebony','R','L','hit','wrong','free','miss'];

export function applyTheme() {
  const root = document.documentElement;
  const dark = S.theme === 'dark' || (S.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  const style = getComputedStyle(root);
  for (const name of colors) palette[name] = style.getPropertyValue('--' + name).trim();
  document.querySelector('meta[name="theme-color"]').content = style.getPropertyValue('--felt').trim();
}

export function initTheme() {
  applyTheme();
  const system = matchMedia('(prefers-color-scheme: dark)');
  system.addEventListener('change', () => {
    if (S.theme === 'auto') applyTheme();
  });
}
