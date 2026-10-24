const test = require('node:test');
const assert = require('node:assert/strict');
const { parseHTML } = require('linkedom');
const NSP = require('../src/rules.js');
const A = 'B000000001', B = 'B000000002', C = 'B000000003';
const card = (id, ad = false) => `<div data-component-type="s-search-result" data-asin="${id}" class="${ad ? 'AdHolder' : ''}"><h2>Product ${id}</h2>${ad ? '<span>Sponsored</span>' : ''}</div>`;
const tile = (id, extra = '') => `<li class="a-carousel-card"><div data-asin="${id}"><a href="/dp/${id}">Product</a></div>${extra}</li>`;
const section = tiles => `<div class="AdHolder"><h2>Brand collection</h2><span class="s-widget-sponsored-label-text">Sponsored</span><ul>${tiles}</ul></div>`;
const page = html => parseHTML(`<html><body><div id="search"><div class="s-main-slot">${html}</div></div></body></html>`).document;
const hidden = doc => [...doc.querySelectorAll('[data-nsp-hidden]')];

test('unique sponsored products stay, exact organic duplicates hide, Sponsored text stays intact', () => {
  const doc = page(card(A) + card(A, true) + card(B, true));
  NSP.reconcile(doc);
  const rows = doc.querySelector('.s-main-slot').children;
  assert.deepEqual(hidden(doc), [rows[1]]);
  assert.ok(rows[2].hasAttribute('data-nsp-retained'));
  assert.match(rows[2].textContent, /Sponsored/);
});

test('a sponsored section is not organic evidence for another sponsored product', () => {
  const doc = page(card(A, true) + section(tile(A)));
  NSP.reconcile(doc);
  assert.equal(hidden(doc).length, 0);
});

test('mixed carousel hides duplicate entry only, keeping shared disclosure and unique and unknown entries', () => {
  const doc = page(card(A) + section(tile(A) + tile(B) + '<li class="a-carousel-card">Unloaded product</li>'));
  NSP.reconcile(doc);
  const ad = doc.querySelector('.AdHolder');
  assert.deepEqual(hidden(doc), [ad.querySelector('li')]);
  assert.ok(ad.hasAttribute('data-nsp-retained'));
  assert.equal(ad.querySelector('.s-widget-sponsored-label-text').textContent, 'Sponsored');
  assert.equal(ad.querySelectorAll('li').length, 3);
});

test('entire section hides only when all individual entries have organic matches', () => {
  const doc = page(card(A) + card(B) + section(tile(A) + tile(B)));
  NSP.reconcile(doc);
  assert.ok(doc.querySelector('.AdHolder').hasAttribute('data-nsp-hidden'));
  assert.equal(doc.querySelectorAll('[data-nsp-retained]').length, 0);
});

test('product links and encoded sponsored redirects identify entries without data-asin', () => {
  const redirect = '/sspa/click?url=' + encodeURIComponent(`/Brand/dp/${A}/ref=ad`);
  const doc = page(card(A) + section(`<li class="a-carousel-card"><a href="${redirect}">Product</a><a href="/dp/${A}">Image</a></li>${tile(B)}`));
  NSP.reconcile(doc);
  assert.equal(hidden(doc).length, 1);
  assert.equal(hidden(doc)[0].tagName, 'LI');
  assert.equal(NSP.linkAsin(`https://example.com/dp/${A}`), null);
  assert.equal(NSP.linkAsin(`/gp/product/${B}`), B);
});

test('unknown IDs, banners and unbounded mixed product groups fail open', () => {
  const doc = page(card(A) + '<div class="AdHolder"><span>Sponsored</span><a href="/dp/'+A+'">A</a><a href="/dp/'+B+'">B</a></div>' + section('<li class="a-carousel-card">Unknown</li>') + '<div class="AdHolder">Sponsored brand banner</div>');
  NSP.reconcile(doc);
  assert.equal(hidden(doc).length, 0);
});

test('reconcile restores products after organic removal or card reuse and handles late organic arrivals', () => {
  const doc = page(card(A, true));
  NSP.reconcile(doc);
  const ad = doc.querySelector('.AdHolder');
  assert.equal(hidden(doc).length, 0);
  const slot = doc.querySelector('.s-main-slot');
  slot.insertAdjacentHTML('beforeend', card(A));
  NSP.reconcile(doc);
  assert.ok(ad.hasAttribute('data-nsp-hidden'));
  assert.equal(NSP.reconcile(doc), false);
  slot.lastElementChild.remove();
  NSP.reconcile(doc);
  assert.equal(hidden(doc).length, 0);
  slot.insertAdjacentHTML('beforeend', card(A));
  ad.setAttribute('data-asin', C);
  NSP.reconcile(doc);
  assert.equal(hidden(doc).length, 0);
});

test('same title with different ASINs is not enough to hide a product', () => {
  const doc = page(card(A) + card(B, true));
  for (const h of doc.querySelectorAll('h2')) h.textContent = 'Identical title';
  NSP.reconcile(doc);
  assert.equal(hidden(doc).length, 0);
});

test('Shop Haul stays hidden independently of sponsored deduplication', () => {
  const doc = page(`<div><div cel_widget_id="MAIN-HAUL_ASIN_RECOMMENDATION-19">Shop Haul</div></div>` + card(B, true));
  NSP.reconcile(doc);
  assert.equal(hidden(doc).length, 1);
  assert.match(hidden(doc)[0].textContent, /Shop Haul/);
  assert.match(NSP.buildCss(), /MAIN-HAUL_ASIN_RECOMMENDATION-/);
  assert.ok(NSP.buildCss().includes('.AdHolder[data-nsp-retained]:not([data-nsp-hidden]):not(.cpc-size-excluded)'));
});

test('sponsorship detected without AdHolder, and ordinary page text preserved', () => {
  const doc = page(card(A) + `<div data-component-type="s-search-result" data-asin="${A}"><h2 aria-label="Sponsored Ad - Product">Product</h2></div>` + '<div><h2>Sponsored by Nobody: A Novel</h2></div>');
  NSP.reconcile(doc);
  assert.equal(hidden(doc).length, 1);
  assert.equal(NSP.isSponsoredRow(doc.querySelector('.s-main-slot').lastElementChild), false);
});


test('blanket cosmetic ad hiding is overridden only for retained, unfiltered rows', () => {
  const doc = page(card(A) + card(A, true) + card(B, true));
  NSP.reconcile(doc);
  const selector = '#search .AdHolder[data-nsp-retained]:not([data-nsp-hidden]):not(.cpc-size-excluded):not([class*="s-p2z-hide-at-"])';
  assert.ok(NSP.buildCss().includes(selector));
  const unique = doc.querySelector('[data-nsp-retained]');
  assert.deepEqual([...doc.querySelectorAll(selector)], [unique]);
  unique.classList.add('cpc-size-excluded');
  assert.equal(doc.querySelectorAll(selector).length, 0);
  unique.classList.remove('cpc-size-excluded');
  unique.classList.add('s-p2z-hide-at-3x');
  assert.equal(doc.querySelectorAll(selector).length, 0);
});
