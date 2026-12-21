# Monopoint

An experimental keyboard for VR and AR, made for people who type with a single pointer: one controller, one hand, or one finger.

The keys are hexagonal tiles that form one large hexagon. Space sits in the centre, the most common English letters surround it, and rarer letters sit further out. That keeps the pointer's trips short for the keys you need most.

## Try it

```
npm install
npm run dev
```

Point at a tile and press. The text appears under the keyboard. Your own keyboard works too, and lights up the matching tiles.

- **Shift** capitalises the next letter.
- **123** switches to digits and symbols, **ABC** switches back.

## Structure

```
index.html           # page, styles, text output
src/layout.js        # which key goes where, and what each key does
src/layout.test.js   # npm test
src/textures.js      # key labels, HUD frame and counter, drawn to canvas
src/main.js          # three.js scene, pointer, animation and post-processing
```

Everything that types goes through one ray, so a VR controller can drive the same code as the mouse. Headset mode is the next step and isn't built yet.

The glow is real bloom, followed by a pass that adds film grain, slight colour fringing and a vignette. Post-processing doesn't run inside a WebXR session, so headset mode will need its own version of the glow.

## Built with

[three.js](https://threejs.org) and [Vite](https://vite.dev). Fonts: Michroma and Share Tech Mono.
