// Word completion: the most common words that start with what you're typing.
import WORDS from './words.js';

const LIST = WORDS.split(' ');

export const currentWord = (text) => text.match(/[a-z']+$/i)?.[0] ?? '';

// "Hel" suggests "Hello", "HEL" suggests "HELLO".
function matchCase(word, typed) {
  if (typed.length > 1 && typed === typed.toUpperCase()) return word.toUpperCase();
  if (typed[0] !== typed[0].toLowerCase()) return word[0].toUpperCase() + word.slice(1);
  return word;
}

export function suggest(text, count = 3) {
  const typed = currentWord(text), lower = typed.toLowerCase(), found = [];
  if (!typed) return found;
  for (const word of LIST) {
    if (word !== lower && word.startsWith(lower)) found.push(matchCase(word, typed));
    if (found.length === count) break;
  }
  return found;
}

// Replaces the word being typed and adds a space.
export const complete = (state, word) => ({
  ...state,
  text: state.text.slice(0, state.text.length - currentWord(state.text).length) + word + ' ',
  shift: false,
});
