# Brick Mosaic Planner

Turns a photo into a flat mosaic plan made of 1x1 pieces, with a printable building plan and a parts list. It runs in the browser on a computer or phone.

Photos are processed on your device and are never uploaded.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or later (the LTS version is best).

```
npm install
npm run dev
```

Open the address it prints, usually <http://localhost:5173>. The first command is only needed once.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app while you work on it |
| `npm run dev:phone` | Also lets phones on the same Wi-Fi open it, using the "Network" address it prints |
| `npm test` | Runs the tests |
| `npm run build` | Makes the finished site in the `dist` folder |
| `npm run preview` | Runs the finished site from `dist` |

If PowerShell will not run `npm`, use `npm.cmd` instead, for example `npm.cmd run dev`.

If a phone cannot connect, the computer's firewall is the usual cause. Publishing the site avoids this.

## Use it

1. **Photo:** choose, take or drop in a photo, or open a saved project.
2. **Background:** remove it automatically, then tidy up with the Erase and Restore brushes.
3. **Size:** pick a canvas size and crop.
4. **Colours, Pieces, Detail:** choose the colours and how simple the picture should be.
5. **Change single cells:** tap a cell in the mosaic, then choose a colour or Empty.
6. **Export:** download the building plan, parts list, picture or project.

Cells you change by hand keep their place when you adjust colours, detail or the background. Changing the photo, size or crop would discard them, as would switching off a colour they use. The app asks first.

A project file contains your photo, so only share it with people who may see the photo.

## Edit the colours

Everything is in `src/palette.json`:

- `colours`: every colour, with its name and hex value. Their order decides the numbers in the plan and settles ties.
- `presets`: the ready-made sets. Each lists colour names. The first is the default.
- `baseplates`: the baseplate colours on offer. The first is the default.

Names in `presets` and `baseplates` must match a name in `colours` exactly. Run `npm test` after editing to check.

Saved sets and projects refer to colours by name. If you rename or remove a colour, the app says so when you open a project that used it.

## Publish it

`npm run build` makes a static site in `dist`. Any static web host can serve that folder. Opening `index.html` directly from disk does not work.

**Before you make it public:** background removal uses `@imgly/background-removal`, which has the AGPL v3 licence. If other people can use your site, you need to offer them its full source code under compatible terms. The usual way is a public repository with an AGPL v3 licence file, and a link to it from the app. IMG.LY also sells other licences.

### GitHub Pages

A free GitHub account needs a public repository for this, and the site is public too.

1. Put this project in a GitHub repository, with `main` as its main branch.
2. In the repository, open **Settings**, then **Pages**, and set **Source** to **GitHub Actions**.
3. Add this file as `.github/workflows/publish.yml`:

   ```yaml
   name: Publish
   on:
     push:
       branches: [main]
   permissions:
     contents: read
     pages: write
     id-token: write
   concurrency: pages
   jobs:
     publish:
       runs-on: ubuntu-latest
       environment:
         name: github-pages
         url: ${{ steps.deploy.outputs.page_url }}
       steps:
         - uses: actions/checkout@v7
         - uses: actions/setup-node@v7
           with:
             node-version: lts/*
         - run: npm ci
         - run: npm test
         - run: npm run build
         - uses: actions/upload-pages-artifact@v5
           with:
             path: dist
         - id: deploy
           uses: actions/deploy-pages@v5
   ```

Each push to `main` then tests and publishes the site. Leave `node_modules` and `dist` out of the repository by listing both in `.gitignore`.

### Faster background removal

It runs several times faster if the web host sends these two headers. GitHub Pages cannot send them, and the app works without them.

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

## Privacy

The only thing the app downloads after it opens is the background removal tool, from IMG.LY's servers, when you first press **Remove background**. That is about 100 MB on a computer and 56 MB on a phone. No photo data is sent.

## Libraries

| Library | Used for | Licence |
|---|---|---|
| `@imgly/background-removal` | Background removal | AGPL v3 |
| `onnxruntime-web` | Runs the removal model | MIT |
| `jsPDF` | The PDF plan | MIT |
| Vite, Vitest | Development and tests | MIT |
| TypeScript | Development | Apache 2.0 |

`npm audit` reports a high severity problem in `zod`, which the background removal library uses. Here it only checks the app's own fixed settings. Do not run `npm audit fix --force`: it installs a much older version of the library.
