import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYS, EMPTY, press, keyFor } from './layout.js';

const byId = (id) => KEYS.find((k) => k.id === id);
const type = (...ids) => ids.reduce((s, id) => press(s, byId(id)), EMPTY);

test('37 tiles fill a hexagon of radius 3 without overlap', () => {
  assert.equal(new Set(KEYS.map((k) => `${k.q},${k.r}`)).size, 37);
  for (const k of KEYS) assert.equal(Math.max(Math.abs(k.q), Math.abs(k.r), Math.abs(k.q + k.r)), k.ring);
});

test('every letter appears once, and common letters are never further out than rarer ones', () => {
  const rings = [...'etaoinshrdlcumwfgypbvkjxqz'].map((c) => {
    const found = KEYS.filter((k) => k.id === c);
    assert.equal(found.length, 1, c);
    return found[0].ring;
  });
  assert.deepEqual(rings, [...rings].sort());
});

test('symbols are unique', () => {
  const symbols = KEYS.map((k) => k.symbol).filter(Boolean);
  assert.equal(new Set(symbols).size, symbols.length);
});

test('typing, one-shot shift, delete, enter and the symbols layer', () => {
  assert.equal(type('shift', 'h', 'e', 'space', 'e', 'enter').text, 'He e\n');
  assert.equal(type('a', 'b', 'delete').text, 'a');
  assert.equal(type('delete').text, '');
  assert.equal(type('layer', 'e', 't', 'a', 'layer', 'e').text, '123e');
});

test('physical keys find their tile', () => {
  assert.equal(keyFor('H').id, 'h');
  assert.equal(keyFor('1').id, 'e');
  assert.equal(keyFor('^'), undefined);
});
