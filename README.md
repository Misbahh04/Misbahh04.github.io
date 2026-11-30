# Misbah Uddin — portfolio

Live: https://misbahh04.github.io

A 3D portfolio for an applied AI engineer. A WebGL field of particles forms a brain in the hero, a lattice of chunks
in "Ask my portfolio", and spells out the source of each answer.

- **Ask my portfolio**: a small BM25 retrieval system over the page's own text. It quotes the best chunk word for word,
  links the section it came from, and refuses when nothing scores high enough.
- Built with Vite, Three.js (custom shaders), GSAP ScrollTrigger and Lenis.

```bash
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
```

Photographs of the Charminar: "Charminar Hyderabad 1" by DidierTais and "Charminar, Hyderabad, Telangana" by
Hari Om Prakash, CC BY-SA 3.0, via Wikimedia Commons.
