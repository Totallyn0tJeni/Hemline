# Hemline

Your closet, edited like a magazine. Photograph your clothes once, and the Today page becomes a cover styled from what you own, for the weather outside.

![The Today page](docs/today.png)

## What it does

- **Closet.** Add a piece with a photo. Hemline cuts out the background, reads the main colour, and sorts by type, colour, season or last worn. With no photo, it draws the piece for you.
- **Today.** Suggests looks for the temperature, rain, season and occasion, and says why it chose them.
- **Outfits.** Mix and match pieces on a flat layout and save the ones you like.
- **Calendar.** Plan looks, record what you wore, get a packing list for a trip, and see the cost per wear of each piece.

## Run it

You need Node.js 20 or newer.

```
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` makes the version to publish, in the `dist` folder. Vercel detects the settings by itself when you import the repository.

## How it works

**Suggestions** (`src/lib/stylist.ts`). Every top and bottom pairing, and every dress, is tried with each layer and shoe. Each look gets a score out of 1:

| Part | Weight | Question it answers |
| --- | --- | --- |
| Warmth | 0.4 | Is the total warmth close to what this temperature needs? |
| Colour | 0.3 | Do the colours sit well together, without too many bright or patterned pieces? |
| Rest | 0.2 | Has it been a while since these were worn? |
| Rain | 0.1 | If it is raining, is something rainproof? |

Pieces outside their season lose points. After the first look, any that reuse pieces already shown are marked down, so "Show another" gives a real change. The slowest step is trying combinations, so each type of clothing is cut to its 12 best candidates first.

These are hand-written rules, not machine learning. The weights are the natural place to experiment: the app already records what gets worn, so a next step is to learn them from that.

**Colour** (`src/lib/colour.ts`). Colours are compared in OKLab, a colour space where equal distances look about equally different to people. The cover paper is the one furthest from every garment on it.

**Photos** (`src/lib/photo.ts`). The background colour is the median of the picture's edges. A flood fill then clears inward from those edges, so a white button survives a white wall. It needs a plain, contrasting background; a busy one is left alone.

**Storage** (`src/lib/store.ts`). Everything is in the browser's own database, through Dexie. Wear counts are worked out from the calendar and never stored twice.

## Before offering it to other people

- **Accounts.** A closet lives in one browser on one device. Sharing it between devices needs sign-in and a server database. All reads and writes go through `store.ts`, so that is the main file to change.
- **Weather.** Open-Meteo's free service is for non-commercial use. A paid product needs one of their paid plans.
- **Name.** Check that "Hemline" is free to use before launching under it.
