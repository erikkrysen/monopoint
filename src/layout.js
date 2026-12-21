// Keyboard layout and typing rules. No three.js in here, so it runs in plain Node.

// Each ring is listed clockwise from the top-left corner. [letters layer, symbols layer]
const RINGS = [
  ['space'],
  [['e', '1'], ['t', '2'], ['a', '3'], ['o', '4'], ['i', '5'], 'delete'],
  [['n', '6'], ['s', '7'], ['h', '8'], ['r', '9'], ['d', '0'], ['l', '-'],
    ['c', "'"], ['u', '"'], ['m', '!'], ['w', ':'], ['f', '('], ['g', ')']],
  [['y', ';'], ['p', '/'], ['b', '@'], ['v', '#'], ['k', '%'], ['j', '&'],
    ['x', '+'], ['q', '='], ['z', '*'], 'enter', ['.', '.'], [',', ','],
    ['?', '?'], ['å', '~'], ['ä', '$'], ['ö', '_'], 'layer', 'shift'],
];

const DIRECTIONS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]; // axial q, r

function ringCells(n) {
  if (n === 0) return [[0, 0]];
  const cells = [];
  let q = 0, r = -n; // top-left corner
  for (const [dq, dr] of DIRECTIONS) {
    for (let i = 0; i < n; i++) { cells.push([q, r]); q += dq; r += dr; }
  }
  return cells;
}

// x, y are tile centres for pointy-top hexagons with a corner radius of 1.
export const KEYS = RINGS.flatMap((keys, ring) => {
  const cells = ringCells(ring);
  return keys.map((key, i) => {
    const [q, r] = cells[i];
    const [id, symbol] = Array.isArray(key) ? key : [key];
    return { id, symbol, ring, q, r, x: Math.sqrt(3) * (q + r / 2), y: -1.5 * r };
  });
});

export const EMPTY = { text: '', shift: false, symbols: false };

export const insert = (state, char) => ({ ...state, text: state.text + char, shift: false });

export function press(state, key) {
  switch (key.id) {
    case 'space': return insert(state, ' ');
    case 'enter': return insert(state, '\n');
    case 'delete': return { ...state, text: [...state.text].slice(0, -1).join('') };
    case 'shift': return { ...state, shift: !state.shift };
    case 'layer': return { ...state, symbols: !state.symbols, shift: false };
  }
  if (state.symbols) return insert(state, key.symbol);
  return insert(state, state.shift ? key.id.toUpperCase() : key.id);
}

// Which tile a character from a physical keyboard belongs to, if any.
export const keyFor = (char) => {
  const c = char.toLowerCase();
  return KEYS.find((k) => k.id === c) ?? KEYS.find((k) => k.symbol === c);
};
