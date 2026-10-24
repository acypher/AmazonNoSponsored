/* Product-level sponsored deduplication. Unknown identities stay visible. */
(() => {
  'use strict';
  const MARKERS = [
    '.puis-sponsored-label-text', '.s-widget-sponsored-label-text', '.puis-label-popover',
    '[aria-label^="Sponsored Ad -"]', '[aria-label*="Sponsored information"]',
    '[aria-label*="on Sponsored ad"]',
  ];
  const ROW = '.s-main-slot > div';
  const HAUL = '[cel_widget_id^="MAIN-HAUL_ASIN_RECOMMENDATION-"]';
  const PRODUCT = '[data-component-type="s-search-result"]';
  const BOUNDARY = '.a-carousel-card, [role="listitem"], li, [data-asin]:not([data-asin=""])';
  function buildCss() {
    // Product decisions require the organic results; never blanket-hide ad markers.
    return `[data-nsp-hidden], ${ROW}:has(${HAUL}) {\n  display: none !important;\n}\n` +
      // A separate cosmetic blocker may hide every AdHolder. Restore only the rows
      // we retained, leaving size exclusions and Amazon's responsive variants alone.
      '#search .AdHolder[data-nsp-retained]:not([data-nsp-hidden]):not(.cpc-size-excluded)' +
      ':not([class*="s-p2z-hide-at-"]) {\n  display: revert !important;\n}\n';
  }
  function hasSponsoredText(el) {
    return [...el.querySelectorAll('span, a, div, p, h2, h3, h4')].some(e =>
      !e.childElementCount && /^\s*Sponsored\s*$/.test(e.textContent));
  }
  function isSponsoredRow(row) {
    return row.classList.contains('AdHolder') || row.matches(MARKERS.join(', ')) ||
      !!row.querySelector(MARKERS.join(', ')) || hasSponsoredText(row);
  }
  function sponsoredRows(doc) {
    return [...doc.querySelectorAll(ROW)].filter(isSponsoredRow);
  }
  const validAsin = value => /^[A-Z0-9]{10}$/i.test(value || '') ? value.toUpperCase() : null;
  function linkAsin(href, depth = 0) {
    if (!href || depth > 2) return null;
    try {
      const url = new URL(href, 'https://www.amazon.com');
      if (!/(^|\.)amazon\.com$/i.test(url.hostname)) return null;
      const id = url.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?]|$)/i);
      if (id) return id[1].toUpperCase();
      return linkAsin(url.searchParams.get('url'), depth + 1);
    } catch { return null; }
  }
  function productIds(root) {
    // A product card's own ID wins over recommendation/accessory links inside it.
    const own = validAsin(root.getAttribute('data-asin'));
    if (own) return new Set([own]);
    const ids = new Set();
    for (const el of root.querySelectorAll('[data-asin]')) {
      const id = validAsin(el.getAttribute('data-asin'));
      if (id) ids.add(id);
    }
    if (ids.size) return ids;
    const links = [...root.querySelectorAll('a[href]')];
    if (root.matches('a[href]')) links.push(root);
    for (const link of links) {
      const id = linkAsin(link.getAttribute('href'));
      if (id) ids.add(id);
    }
    return ids;
  }
  function productEntries(row) {
    if (row.matches(PRODUCT)) return [row];
    const candidates = new Set(row.querySelectorAll(BOUNDARY));
    for (const link of row.querySelectorAll('a[href]')) {
      if (!linkAsin(link.getAttribute('href'))) continue;
      const container = link.closest(BOUNDARY);
      // With no reliable boundary, treat the whole section as one group.
      candidates.add(container && row.contains(container) ? container : row);
    }
    return [...candidates].filter(el => ![...candidates].some(other => other !== el && other.contains(el)));
  }
  function hiddenProducts(doc) {
    const rows = [...doc.querySelectorAll(ROW)];
    const organic = new Set();
    for (const row of rows) {
      if (!row.matches(PRODUCT) || isSponsoredRow(row) || row.querySelector(HAUL)) continue;
      for (const id of productIds(row)) organic.add(id);
    }
    const hidden = new Set();
    const retained = new Set();
    for (const row of rows) {
      if (row.matches(HAUL) || row.querySelector(HAUL)) { hidden.add(row); continue; }
      if (!isSponsoredRow(row)) continue;
      const entries = productEntries(row);
      for (const entry of entries) {
        const ids = productIds(entry);
        if (ids.size && [...ids].every(id => organic.has(id))) hidden.add(entry);
      }
      if (entries.length && entries.every(entry => hidden.has(entry))) hidden.add(row);
      else retained.add(row); // preserves the original Sponsored disclosure and controls
    }
    return { hidden, retained };
  }
  function reconcile(doc) {
    const { hidden, retained } = hiddenProducts(doc);
    let changed = false;
    for (const [attr, desired] of [['data-nsp-hidden', hidden], ['data-nsp-retained', retained]]) {
      for (const el of doc.querySelectorAll(`[${attr}]`)) {
        if (!desired.has(el)) { el.removeAttribute(attr); changed = true; }
      }
      for (const el of desired) {
        if (!el.hasAttribute(attr)) { el.setAttribute(attr, ''); changed = true; }
      }
    }
    return changed;
  }
  const api = { MARKERS, ROW, HAUL, buildCss, isSponsoredRow, sponsoredRows,
    hasSponsoredText, linkAsin, productIds, productEntries, hiddenProducts, reconcile };
  globalThis.NSP = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
