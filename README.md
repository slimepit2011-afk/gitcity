# GitCity

**Turn any codebase into a living 3D architectural harbor.**

Directories become waterfront districts, source files rise into photorealistic skyscrapers scaled by lines of code, and recent git activity illuminates the skyline — all framed by real planar-reflective ocean water, a cable-stayed harbor bridge, gliding bay ferries, and an adaptive Apple VisionOS Liquid Glass interface.

**[Live Demo → gitcityhk.vercel.app](https://gitcityhk.vercel.app/)**

![GitCity — Architectural 3D Codebase Harbor](./public/preview.png)

---

## Highlights

- **Photorealistic Multi-Archetype Architecture** — Six distinct real-world facade materials (curtain-wall glass, anodized bronze, charcoal steel, Manhattan limestone, smoked obsidian, and travertine glazing with PBR `NormalGL` maps) across five tower archetypes: tiered setbacks, octagonal landmarks, sloped-crown high-rises, commercial slabs, and planted-roof courtyard pavilions.
- **Living Coastal Scenery (風景)** — Real Three.js planar-reflective `Water` mirroring the skyline and bridge, `PCFSoftShadowMap` directional shadows, CC0 PBR asphalt avenues, concrete seawall embankments, park grass strips, multi-tiered urban trees, warm promenade streetlamps, moving bridge traffic, gliding harbor ferries, and forested coastal mountains.
- **Three Real-Time HDRI Atmospheres** — Switch seamlessly between **Golden Hour**, **Blue-Hour Dusk**, and **Coastal Daylight** (`T` key or top-right pill), crossfading Poly Haven HDRIs, sun angles, water reflections, window emissives, and adaptive dark/light frosted glass chrome.
- **Spotlight Search-to-Fly (`⌘K`) & Architectural Dossier** — Jump to any file or district with occlusion-scored unobstructed camera fly-to animations, inspect syntax-highlighted source code, commit history, and architectural metrics in a slide-over `Instrument Serif` Liquid Glass drawer.
- **Read-Only Local Repository Scanner** — When run locally via Vite, switch between the built-in `hyperion-core` demo metropolis and any local repository on disk (automatically skipping `node_modules`, `.git`, build outputs, binaries, and sensitive files).

![GitCity — Golden Hour & Architectural Dossier Inspector](./public/preview-inspector.png)

---

## Keyboard Controls

| Shortcut | Action |
| --- | --- |
| `⌘K` / `Ctrl+K` | Open Spotlight search-to-fly palette |
| `1` – `5` | Switch camera presets (`Overview`, `Harbor`, `Aerial`, `Street`, `Top`) |
| `WASD` / Arrows / `Q` `E` | Free-flight camera cruising |
| `T` | Cycle atmosphere (`Golden` → `Dusk` → `Day`) |
| `H` | Focus mode (hide/show HUD chrome) |
| `R` / `Esc` | Reset camera / close active drawer or modal |

---

## Local Development

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/` to explore the built-in demo city or scan local repositories via the top-left switcher.

```bash
npm run typecheck   # Strict TypeScript check
npm run build       # Production Vite bundle
```

---

## Tech Stack

- **3D Engine:** Three.js (`InstancedMesh`, `Water`, `RGBELoader`, `PMREMGenerator`, `PCFSoftShadowMap`, `OrbitControls`)
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Build & Local Scanner:** Vite 8 + read-only Node middleware (`server/scanner.ts`)
- **CC0 Environment Assets:** Poly Haven HDRIs & ambientCG PBR texture maps
