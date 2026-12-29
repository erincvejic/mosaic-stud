# Brick Mosaic Planner

Turn a photo into a mosaic you can build from small 1x1 bricks. You get a printable, numbered building plan and a list of the pieces you need.

### [Open the app](https://erincvejic.github.io/mosaic-stud/)

It's free and runs in your web browser, with nothing to install and no account. **Your photo stays on your device and is never uploaded.**

## What you can do

- Make mosaics from 8x8 to 128x128 studs, square or rectangular
- Remove the background from a photo
- Choose from 25 brick colours, or use a ready-made set such as Greyscale, Portrait or Landscape
- See it in square or round pieces, on different baseplate colours
- Change single pieces by hand
- Download a PDF building plan, a parts list and a picture

## How to make a mosaic

1. **Choose a photo.** Clear photos with one main subject work best. You can use one from your device or take a new one.
2. **Remove the background** if you'd like to. Fix any mistakes with the Erase and Restore brushes.
3. **Pick a size**, then move and zoom the crop. Bigger mosaics show more detail but need more pieces.
4. **Choose your colours.** Switch off any you don't have or don't want to buy.
5. **Adjust the detail.** Lower settings give a simpler picture that's easier to build.
6. **Fix single pieces.** Tap one in the mosaic, then choose a new colour or leave it empty.
7. **Download your plan** from the Export section.

**View from a distance** shows how the mosaic will look from across a room.

### How big will it be?

| Studs | Finished size | Pieces |
|---|---|---|
| 16 x 16 | 12.8 x 12.8 cm | 256 |
| 32 x 32 | 25.6 x 25.6 cm | 1,024 |
| 48 x 48 | 38.4 x 38.4 cm | 2,304 |
| 48 x 64 | 38.4 x 51.2 cm | 3,072 |
| 64 x 64 | 51.2 x 51.2 cm | 4,096 |
| 96 x 96 | 76.8 x 76.8 cm | 9,216 |

You need fewer pieces if you leave some of the baseplate empty.

## Building from the plan

The PDF splits the mosaic into sections of up to 16x16 studs, with one page for each. Every square has a number that matches a colour in the parts list, so the plan still works printed in black and white. A diagonal line means leave that square empty.

The parts list can include 5% or 10% spare pieces. Before you order, check that each colour is sold in the piece you want. Colours on screen may differ slightly from real bricks.

## Questions

**Where does my photo go?**
Nowhere. All the work happens in your browser. The first time you remove a background, the app downloads the tool that does it (about 56 MB on a phone or 100 MB on a computer), but your photo isn't sent.

**Can I finish later, or on another device?**
Yes. Choose **Save project**, then use **Open a saved project** when you're ready. The app doesn't save your work by itself, so do this before closing the page. The project file contains your photo, so only share it with people you're happy to show it to.

**Background removal is slow or doesn't work. What can I do?**
It needs a lot of memory, so close other tabs and try again, or use a computer. You can also paint the background out with the Erase brush.

## For developers

The app is a static site written in TypeScript and built with Vite. With [Node.js](https://nodejs.org) 22.12 or later:

```
npm install
npm run dev
```

`npm test` runs the tests and `npm run build` makes the finished site in `dist`. Each push to `main` tests and publishes the site through GitHub Actions.

Colours, ready-made sets and baseplates are in `src/palette.json`. Sets and baseplates refer to colours by name, so run `npm test` after editing it.

## Licence

This project uses the [GNU GPL v3](LICENSE). Background removal uses [`@imgly/background-removal`](https://github.com/imgly/background-removal-js), which has the GNU AGPL v3 licence, so if you host your own version you must offer its users the full source code. It also uses [jsPDF](https://github.com/parallax/jsPDF) and [ONNX Runtime Web](https://github.com/microsoft/onnxruntime), both under the MIT licence.

This is an independent hobby project. It isn't affiliated with or endorsed by any brick manufacturer.
