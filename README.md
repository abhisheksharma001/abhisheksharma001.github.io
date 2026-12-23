# abhisheksharma001.github.io

My site: a voxel island where every building is a project. Live at https://abhisheksharma001.github.io

- `src/scene.js` builds the island in Three.js. All movement is a function of one 8-second loop, so the same scene also makes the banner on my GitHub profile.
- `src/skyline.mjs` turns my GitHub data into the block-per-day skyline.
- `src/main.js` handles the page. `index.html` and `style.css` are plain files.
- The numbers come from `data.json` in my [profile repo](https://github.com/abhisheksharma001/abhisheksharma001), refreshed once a day.

```sh
npm install
npm run build
npm run serve   # http://localhost:8741
```

`assets/js` is committed because GitHub Pages serves this repo as it is, with no build step.

Fonts: Pixelify Sans and Hanken Grotesk, both under the SIL Open Font License.
