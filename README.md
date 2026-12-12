# Atelier Tea — immersive frontend

This project continues the existing static Atelier Tea site and layers Three.js scenes and GSAP/ScrollTrigger motion into its current sections. The original product content, photography, navigation destinations, and responsive layout are retained.

## Run locally

Open the project with a local HTTP development server, such as VS Code Live Server. A Python installation can also serve it with `python -m http.server 8000`, then open `http://localhost:8000`. The page imports Three.js and GSAP as pinned ES modules from jsDelivr, so a network connection is needed for the 3D scenes. If those imports or WebGL fail, the HTML tin, cup illustration, photographs, and product cards remain visible.

## Scene mounts

| Area | Host | Canvas mount | Static fallback |
| --- | --- | --- | --- |
| Hero tin, cup, steam, and leaves | `#hero-3d-container` | `#hero-3d-canvas-root` | `.hero-tin.scene-fallback`, `.hero-cup-fallback`, `.hero-botanical-leaf` |
| Origin cup and leaves | `#origin-3d-container` | `#origin-3d-canvas-root` | `.origin-cup-fallback.scene-fallback` |
| Craft leaves | `#story .craft-image` | `#story-leaves-canvas-root` | `.craft-photo` |
| Chai ritual | `#ritual-3d-container` | `#ritual-3d-canvas-root` | `.ritual-fallback-objects` |
| Featured blend selector | `#collection-3d-container` | `#collection-3d-canvas-root` | `.blend-fallback-products` |
| Product cards | `#product-display-*` | `#product-3d-root-*` | `.product-tin.scene-fallback` and `.product-image` |

All renderer roots use `.three-scene-target`. Scene CSS lives in `css/scene-layout.css`; scene construction, resize handling, reduced-motion support, lazy product interaction, and ScrollTrigger wiring live in `js/main.js`.

## Experience details

- The hero tea tin and steaming porcelain cup are built from Three.js meshes and generated label artwork. The cup gently drifts, steam curls rise and soften, and five leaves float into view when the hero scene becomes active. Lightweight CSS fallbacks immediately show drifting leaves, a moving cup, and rising steam while the scene loads; they remain if WebGL is unavailable.
- The origin chapter contains a porcelain cup, green tea surface, steam, and floating leaf meshes. The craft photograph stays intact under its floating leaves.
- Product cards use one shared WebGL renderer. It moves to the focused or hovered card, builds that card's tin, and returns to its existing static tin when interaction ends.
- The featured collection stage presents Jade Reserve, Golden Hour, Rose No. 8, and Afterglow. The buttons use `[data-blend-choice]`; `#blend-name`, `#blend-category`, `#blend-description`, `#blend-notes`, and `#blend-price` show the selected tea. The matching featured purchase button is `#featured-add-to-cart`.
- The chai ritual has four HTML step buttons (`[data-ritual-step="0"]` through `[data-ritual-step="3"]`) and previous/next controls `#ritual-previous` and `#ritual-next`. The Three.js scene listens for those selections and changes the ingredient, brew color, and pour state. Keep the `.ritual-fallback-objects` illustration available until the scene is ready.
- Product prices and the shopping bag use Indian rupees (₹). Each product card price is rendered below its name. Buttons marked `[data-cart-add]` update the front-end shopping bag, opened by `#cart-open`; `#cart-dialog` contains the item list and subtotal. This is a client-side demonstration cart with no checkout or payment service.
- GSAP/ScrollTrigger reveal the existing editorial content and tie scene movement to scroll. Continuous scene ticks pause offscreen, pixel ratio is capped, and `prefers-reduced-motion` disables automatic motion.
- No npm packages, GSAP plugins beyond ScrollTrigger, GLB models, or animation frameworks beyond the requested Three.js/GSAP are added.
