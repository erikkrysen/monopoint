# Monopoint

**A keyboard for XR when you only have one way to point.**

**[Try it live → monopoint.krysen.se](https://monopoint.krysen.se)**

Typing in VR and AR usually assumes two controllers or two hands. Many people have one: a headset that ships with a single controller, one hand busy or injured, limited mobility, or simply gaze or a finger as the only pointer. Monopoint is an experiment in making one pointer enough.

## The idea

- **Short trips for common keys.** The 37 keys are hexagons arranged in one large hexagon. Space sits in the centre, the most common English letters surround it, and rare letters sit at the edge.
- **Fewer presses per word.** Suggestions appear above the keyboard as you type. One press finishes the word.
- **Clear targets.** Keys lift and light up when aimed at, so you know what you'll hit before you press.

## Try it

In the browser, your mouse or finger acts as the controller.

- **Shift** capitalises the next letter. **123** switches to digits and symbols.
- **Suggestions:** point at one to finish the word, or press Tab.
- Your own keyboard works too, and lights up the matching keys.

Headset support (WebXR) is next. All input already goes through a single ray, so a controller will drive the same code as the mouse.

## Run locally

```
npm install
npm run dev
npm test
```

## How it's built

[three.js](https://threejs.org) and [Vite](https://vite.dev). The glow is real bloom, plus a pass for film grain, colour fringing and vignette.

```
src/layout.js     which key goes where, and what each key does
src/suggest.js    word completion from src/words.js
src/routing.js    suggestions drawn as a routing diagram
src/main.js       scene, pointer, animation, post-processing
tools/words.mjs   rebuilds the word list
```

## Credits

Fonts: Michroma and Share Tech Mono. Word frequencies: [OpenSubtitles 2018 list](https://github.com/hermitdave/FrequencyWords) by Hermit Dave, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `src/words.js` is derived from it and keeps that licence. Swear words are filtered out with the [LDNOOBW list](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words).

## Licence

© 2026 Erik Krysén. All rights reserved: feel free to look around and learn from it, but please ask before reusing the code. The word list (`src/words.js`) is the exception and stays under CC BY-SA 4.0.
