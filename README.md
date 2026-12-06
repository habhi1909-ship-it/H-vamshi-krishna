<div align="center">

# Vamshi Krishna — 3D Portfolio

**Multidisciplinary designer · B.Arch, BIT Mesra**

A scroll-driven 3D portfolio: meet me, ride a bike through a portal onto a road in the sky past my buildings,
then come back out into a museum of my photography and freelance work.

<a href="LICENSE"><img src="https://img.shields.io/badge/code-MIT-blue.svg?style=flat" alt="License MIT"></a>
<img src="https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=white" alt="React 18">
<img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript 5">
<img src="https://img.shields.io/badge/three.js-r169-000000?style=flat&logo=three.js&logoColor=white" alt="three.js r169">
<img src="https://img.shields.io/badge/Vite-5-646CFF?style=flat&logo=vite&logoColor=white" alt="Vite 5">

</div>

---

## The journey

1. **Hello** — a 3D character of me that follows your cursor, with my story and résumé as you scroll.
2. **The ride** — the character rides a bike along a floating road toward a glowing portal.
3. **The world** — through the portal, a road in the sky lined with my architecture projects as white models.
   The camera stops at each one; open a glass panel with the drawings, renders and the story behind it:
   - Breathing Courtyard Clubhouse
   - Project Kosra
   - Mugenjo · Microliving
   - The Global Museum of Architecture
   - Project Patra
   - Pancha Mahabhuta (group housing)
4. **The exit portal** — at the end of the road, back out onto the website.
5. **The museum** — three rooms under the same sky, with a dock to move between them:
   - **Gallery** — my photographs flying through the air like sheets of paper; bring the cursor in and they gather into a sphere you can spin.
   - **Projects** — freelance renders, interiors and films (films play on hover).
   - **About** — a little chrome bot and my story, ending on the last line of the site.

## Run it locally

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into web/dist
npm run preview    # preview the build
```

## Editing the content

| What | Where |
| --- | --- |
| About text, résumé | `web/src/App.tsx` (`COPY`), `web/src/ui/Resume.tsx` |
| Buildings on the sky road (models, positions, camera stops, popups) | `web/src/data/worldLayout.json` — or the visual editor at `/?admin` |
| Building models | `web/public/models/world/*.glb` |
| Project sheets shown in the popups | `web/public/projects/<project>/` |
| Museum: photos, freelance work, films, About track, last line | `web/src/museum/museumData.ts` |
| Museum media | `web/public/museum/photos/`, `web/public/museum/work/` |

### Online editing (optional)

`/?admin` opens an editor for the sky road: add or remove GLB buildings (compressed in the browser), move them,
set camera stops and fill in each building's popup. On your own computer (`npm run dev`) it saves straight into
the project files. To edit the live site without code, connect a free Supabase project — see
[`supabase/README.md`](supabase/README.md).

## Deploying

Every push to `main` builds the site and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`). One-time setup: in the repository, **Settings → Pages → Source → GitHub Actions**.

## Built with

React Three Fiber · drei · three.js · framer-motion · GSAP · zustand · Vite · TypeScript, with models prepared in
Blender, Rhino and D5 Render.

## Credits & license

Built on top of [sen-3d-resume](https://github.com/dayinji/sen-3d-resume) by Sen Zheng, an open-source
scroll-driven 3D résumé. The **code** is under the MIT License (see [`LICENSE`](LICENSE)).

My **personal content** — photographs, renders, films, architectural projects, models and text — is
© Vamshi Krishna, all rights reserved, and is **not** covered by the MIT License. See [`NOTICE`](NOTICE).

## Contact

- Email — [8ightarchitects@gmail.com](mailto:8ightarchitects@gmail.com)
- Instagram — [@abhi.perspective](https://instagram.com/abhi.perspective)
- Fiverr — [@abhii1909](https://www.fiverr.com/abhii1909)
