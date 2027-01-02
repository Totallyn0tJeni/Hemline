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

**Photos** (`src/lib/photo.ts`). Each photo is shrunk to 720 pixels on its longest side first, because a phone photo straight off the camera is several megabytes. The cut-out then uses the IMG.LY background removal model (`@imgly/background-removal`), which runs inside the browser, so the photo never leaves the device. The model downloads the first time, which takes a while, so the page shows a progress bar for the download and then for the cut. If the model can't load, for example offline, a simpler cut-out takes over: it reads the background colour from the picture's edges and clears inward from them with a flood fill, so a white button survives a white wall. That one needs a plain, contrasting background.

**Storage** (`src/lib/store.ts`). Everything is in the browser's built-in database (IndexedDB), through Dexie. Wear counts are worked out from the calendar and never stored twice.

### Why the browser's built-in database and not local storage

Local storage is the simpler choice, and it would break this app. It holds only text, about 5 megabytes per site. A photo would have to be turned into text first (base64), which makes it about a third bigger, so a handful of garments would fill it, and the next save would fail with a quota error.

The browser's built-in database has room for a whole closet and stores files directly. Since version 3, each photo is saved as a binary file (a blob) instead of text, with no size penalty. Closets saved before that are converted once, the first time the new version opens. Backups are still plain text files, so photos are turned back into text only while a backup is written or restored.

## Before offering it to other people

- **Accounts.** A closet lives in one browser on one device. Sharing it between devices needs sign-in and a server database. All reads and writes go through `store.ts`, so that is the main file to change.
- **Weather.** Open-Meteo's free service is for non-commercial use. A paid product needs one of their paid plans.
- **Cut-out licence.** `@imgly/background-removal` uses the AGPL licence. An open source app can use it freely. A closed, paid app would need IMG.LY's commercial licence, or would have to share all of its own code.
- **Name.** Check that "Hemline" is free to use before launching under it.
- **Known package warning.** `npm audit` reports a high warning in zod, which the cut-out library uses to check its own settings. The fix is in zod 4, and the library still asks for zod 3. The warning is about very large inputs to zod, and Hemline only passes the library its own small settings, so the risk is low. Update the library when a version that uses zod 4 comes out.
