/* Keep unique sponsored products, hiding only organic duplicates and Shop Haul. */
(() => {
  'use strict';
  const NSP = globalThis.NSP;
  const style = document.createElement('style');
  style.id = 'nsp-style';
  style.textContent = NSP.buildCss();
  (document.head || document.documentElement).appendChild(style);
  let timer = null;
  function sweep() {
    timer = null;
    if (NSP.reconcile(document)) document.dispatchEvent(new Event('nsp:updated'));
  }
  const schedule = () => { if (!timer) timer = setTimeout(sweep, 100); };
  const start = () => {
    sweep();
    new MutationObserver(schedule).observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['data-asin', 'href', 'aria-label', 'class'],
    });
  };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
