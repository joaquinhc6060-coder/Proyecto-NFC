import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { applyPromotion } from '../src/lib/pricing.js';

const catalog = JSON.parse(readFileSync(new URL('../src/data/products.json', import.meta.url), 'utf8'));
const { categories, products } = catalog;
const byId = new Map(products.map(p => [p.id, p]));

test('individual prices stay at the agreed price without a December promotion', () => {
  for (const id of ['placa-nfc-negra', 'placa-nfc-azul', 'pulsera-nfc']) {
    const product = byId.get(id);
    assert.equal(product.price, 14990);
    assert.equal(product.regularPrice, undefined);
    assert.equal(product.promotion, undefined);
    assert.equal(applyPromotion(product, '2026-12-15T12:00:00-03:00').price, 14990);
    assert.equal(applyPromotion(product, '2027-01-01T00:00:00-03:00').price, 14990);
  }
});

test('product ids are unique, URL-safe and belong to a known category', () => {
  assert.equal(byId.size, products.length);
  const categoryIds = new Set(categories.map(c => c.id));
  for (const p of products) {
    assert.match(p.id, /^[a-z0-9-]+$/, p.id);
    assert.ok(categoryIds.has(p.category), `${p.id} has unknown category ${p.category}`);
  }
});

test('catalog has the agreed products and launch prices', () => {
  const expected = {
    'placa-nfc-negra': 14990, 'placa-nfc-azul': 14990, 'pulsera-nfc': 14990,
    'pack-duo': 24990, 'pack-familia': 44990, 'pack-manada': 62910,
  };
  assert.deepEqual(Object.fromEntries(products.map(p => [p.id, p.price])), expected);
});

test('pack savings and per-unit prices match the commercial offer', () => {
  const offer = {
    'pack-duo': { regular: 29980, savings: 4990, unit: 12495 },
    'pack-familia': { regular: 59960, savings: 14970, unit: 11247.5 },
    'pack-manada': { regular: 89940, savings: 27030, unit: 10485 },
  };
  for (const [id, o] of Object.entries(offer)) {
    const p = byId.get(id);
    assert.equal(p.regularPrice, o.regular, id);
    assert.equal(p.regularPrice - p.price, o.savings, id);
    assert.equal(p.price / p.units, o.unit, id);
  }
  assert.equal(byId.get('pack-duo').freeShipping, false);
  assert.equal(byId.get('pack-familia').freeShipping, true);
  assert.equal(byId.get('pack-manada').freeShipping, true);
});

test('complements exist and never repeat the current product', () => {
  for (const p of products) {
    assert.ok(p.complements.length > 0, `${p.id} has no complements`);
    for (const id of p.complements) {
      assert.ok(byId.has(id), `${p.id} references missing ${id}`);
      assert.notEqual(id, p.id, `${p.id} lists itself as complement`);
    }
  }
});

test('every product has a configurable viewer, colors and complete page content', () => {
  for (const p of products) {
    assert.ok(['flip', 'model', 'none'].includes(p.viewer.mode), p.id);
    assert.ok(p.colors.length >= 1, p.id);
    for (const c of p.colors) assert.match(c.hex, /^#[0-9a-f]{6}$/i, `${p.id}/${c.id}`);
    assert.ok(p.cardImages.length >= 1 && p.description && p.notice, p.id);
    assert.ok(p.features.length && p.specs.length, p.id);
  }
});

test('every gallery image and viewer face exists in public/', () => {
  const exists = path => existsSync(new URL(`../public${path}`, import.meta.url));
  for (const p of products) {
    assert.ok(p.gallery.length >= 2, `${p.id} gallery too short`);
    for (const item of p.gallery) {
      if (item.type) continue;
      assert.ok(item.alt, `${p.id} image without alt text`);
      assert.ok(exists(item.src), `${p.id} missing ${item.src}`);
    }
    for (const src of p.cardImages) assert.ok(exists(src), `${p.id} missing card image ${src}`);
    if (p.viewer.mode === 'flip') {
      for (const color of p.colors) {
        const folder = color.imagesFrom || p.id;
        for (const face of ['frente', 'reverso']) assert.ok(exists(`/assets/products/${folder}/${face}.webp`), `${p.id}/${color.id} missing ${face}`);
      }
    }
  }
});

test('plate colour variants have their own commercial name, card image and two physical faces', () => {
  const exists = path => existsSync(new URL(`../public${path}`, import.meta.url));
  const expected = {
    negro: { name: 'Placa NFC Vigio · Negra', image: '/images/vigio-placa-negra-llavero.png', front: '/images/vigio-placa-negra-llavero.png', back: '/images/vigio-placa-negra-llavero-nfc.png' },
    azul: { name: 'Placa NFC Vigio · Azul', image: '/images/vigio-placa-azul-llavero.png', front: '/images/vigio-placa-azul-llavero.png', back: '/images/vigio-placa-azul-llavero-nfc.png' },
  };
  for (const id of ['placa-nfc-negra', 'placa-nfc-azul']) {
    for (const color of byId.get(id).colors) {
      const variant = expected[color.id];
      assert.ok(variant, `${id}/${color.id} is not a recognised plate variant`);
      assert.equal(color.displayName, variant.name, `${id}/${color.id} has an incoherent title`);
      assert.equal(color.cardImage, variant.image, `${id}/${color.id} has an incoherent card image`);
      assert.ok(exists(variant.image), `${id}/${color.id} missing card image`);
      assert.ok(exists(variant.front) && exists(variant.back), `${id}/${color.id} missing a viewer face`);
      assert.notEqual(variant.front, variant.back, `${id}/${color.id} cannot reuse the same face on both sides`);
    }
  }
});

test('bracelet specs use strap measures and never pet-plate fields', () => {
  const labels = byId.get('pulsera-nfc').specs.map(s => s.label);
  assert.deepEqual(labels, ['Largo de la correa', 'Ancho', 'Material', 'Resistencia al agua']);
});
