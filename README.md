# The Mince Pie Challenge

A static blind-tasting app for a shared iPad, built with JavaScript and Vite. All sources, stock, orders and scores live in this browser’s local storage; there is no server or account.

## Run locally

```sh
npm install
npm run dev
```

Open the printed local URL. To use your iPad, put it on the same Wi-Fi as your Mac and open the **Network** URL Vite prints (usually `http://YOUR-MAC-IP:5173`). Keep the Mac running. Use the same URL each time: browser storage belongs to the exact site address, port and browser.

## Party flow

1. In **Host setup**, enter PIN `555`, then enter each plate number, source and quantity. Sources appear only on this screen until the challenge finishes. The PIN is requested on every visit, including after leaving and returning, using the back button or refreshing. It is a simple privacy gate with a hard-coded PIN, not server authentication.
2. In **Order pies**, guests enter a name, choose a count, hot/cold and any combination of cream, custard and ice cream. Serving choices apply to the whole order. Each order draws distinct available varieties uniformly at random and immediately reserves one whole pie of each.
3. In **Kitchen**, prepare the numbered pies and mark the order served. A pending order can be cancelled to return its stock.
4. In **Score pies**, guests select their name and save a whole-number rating from 1–5 for each pie. 1/5 means one of the worst mince pies you’ve ever had; 5/5 means you want to leave the party immediately to buy some. Saved scores are final. Duplicate names are allowed; the host should encourage distinct names.
5. **Results** ranks by average score, showing rating counts. Exactly every third individual pie rating publishes a new snapshot. Unpublished ratings never affect that snapshot, even after a reload. Equal averages share a rank; display values are rounded to two decimal places.
6. **Finish & reveal sources** publishes every remaining rating, reveals the sources and closes ordering/scoring. The app warns about unfinished orders. Finishing is final within the app.

For eight packs of six, add plate numbers 1–8 with six pies each: 48 pies in total. The app supports other quantities and numbers of varieties too.

Stock totals can be adjusted while the challenge is running, but cannot be lowered below reserved stock. Sources and plate numbers lock after the first order. Set total stock to zero before ordering to exclude a variety.

## Data and backups

Use Safari in a normal tab on the shared iPad. Storage persists across refreshes and browser restarts, but clearing site data or using private browsing can lose it. Download a JSON backup from Host setup during the party and before changing site addresses. Older /10 data and backups are converted to /5 by halving and rounding up (for example, 9/10 becomes 5/5); the existing publication snapshot stays frozen. Restoring validates the file and asks before replacing current data. Backups contain guest names and the secret source mapping.

Local development and GitHub Pages have separate storage. To move a challenge, download a backup from the old address and restore at the new one. There is no multi-device syncing. Use one tab for ordering and scoring. The application does not support offline loading; keep Wi-Fi available and the local server running during local use. Fonts have system fallbacks if Google Fonts is unavailable.

## Check and build

```sh
npm test
npm run test:browser
npm run build
npm run preview
```

Browser checks focus on WebKit (Safari engine) with an iPad landscape profile. If needed, install their binaries with `npx playwright install webkit` first.

The generated `dist/` folder is the static site. Relative asset paths and hash navigation support a GitHub Pages project subdirectory.

## Publish later

Push this folder to a GitHub repository on branch `main`. In the repository, select **Settings → Pages → Build and deployment → Source: GitHub Actions**. The included workflow tests, builds and deploys the site. For a repository named `mincePieChallenge`, the site address is `https://garyjoy.github.io/mincePieChallenge/`.

Nothing has been pushed or published by the local setup.
