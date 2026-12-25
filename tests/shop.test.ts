import { existsSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
vi.stubGlobal('addEventListener', () => {}); vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
const { giftFrom, LEVELS, levelOf, products, withTrip } = await import('../src/shop');
test('every product has its pictures, whole-riyal prices, and a fifth off with a whole trip', () => {
  expect(new Set(products.map((p) => p.id)).size).toBe(products.length);
  for (const p of products) { expect(existsSync(`public/shop/${p.id}.webp`) && existsSync(`public/shop/s/${p.id}.webp`), p.id).toBe(true); expect(Number.isInteger(withTrip(p)), p.id).toBe(true); expect(withTrip(p)).toBe(p.id === 'passport' ? 0 : p.price * 0.8); expect(p.specs.ar.length).toBe(p.specs.en.length); }
});
test('the gift follows the trip and never costs more than its level', () => {
  expect(levelOf(1499)).toBeUndefined(); expect(levelOf(1500)?.gift).toBe(100); expect(levelOf(2999)?.gift).toBe(100); expect(levelOf(6000)?.gift).toBe(350);
  for (const p of products) { const from = giftFrom(p); if (from) expect(p.price).toBeLessThanOrEqual(levelOf(from)!.gift); else expect(p.price).toBeGreaterThan(LEVELS.at(-1)!.gift); }
});
