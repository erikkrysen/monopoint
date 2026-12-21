import test from 'node:test';
import assert from 'node:assert/strict';
import { suggest, complete, currentWord } from './suggest.js';
import { EMPTY } from './layout.js';

test('suggests common words for the word being typed, never the word itself', () => {
  assert.deepEqual(suggest('say hel'), ['help', 'hello', 'hell']);
  assert.deepEqual(suggest('the'), ['there', 'they', 'them']);
  assert.deepEqual(suggest('say '), []);
  assert.deepEqual(suggest('xyzzy'), []);
});

test('follows the case you typed, and rejoins contractions', () => {
  assert.equal(suggest('Hel')[0], 'Help');
  assert.equal(suggest('HEL')[0], 'HELP');
  assert.equal(suggest("don'")[0], "don't");
});

test('completing replaces only the current word', () => {
  assert.equal(currentWord('one two'), 'two');
  assert.equal(complete({ ...EMPTY, text: 'Say hel', shift: true }, 'hello').text, 'Say hello ');
  assert.equal(complete({ ...EMPTY, text: 'Say hel', shift: true }, 'hello').shift, false);
});
