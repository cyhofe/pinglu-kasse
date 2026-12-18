# 🐧 PINGLU Kasse

Offline cashier app for the **PINGLU** bar, an inflatable iglu bar at the **Zuger Chesslete** (Fasnacht Zug, Thursday 4 February 2027).
Motto: *"Pingluine von Madagaskar – lächeln und trinken, Männer!"*

The app runs in the browser of an iPad, tablet, **smartphone** (iPhone or Android) or laptop. Each device is its own Kasse; at the end each one exports its CSV and sends it (e.g. by WhatsApp). It is loaded once over Wi-Fi or a phone hotspot and then works **without internet** for the whole event.

---

## Why this app

At the bar we need to:

- charge drinks quickly with fixed prices,
- add the **Fr. 2.– cup deposit (Becherdepot)** to every drink and pay it back when cups are returned,
- take **cash** (with a change calculator) or **TWINT** to a private phone number,
- run **several tills (Kassen)** on several devices at the same time,
- know at the end how much money came in (cash / TWINT) and how many cups went out and came back, because we buy the cups from the organiser and return the unused ones for a refund.

Off-the-shelf POS apps need accounts, internet or new devices. This app is one small web page that runs on old iPads too, costs nothing and works offline.

## Features

| Feature | How it works |
|---|---|
| Drinks | All drinks on one screen as buttons with the icon on top and the name below, all the same size. No price on the button: it shows in the order list after tapping. Colour = group (Bier, Wein, Longdrinks, Kafi, Shots, Alkoholfrei), same colours next to each other. On phones and tablets the app switches to full screen at the first tap (iPhone: only when opened from the home screen). |
| Order list | Always visible on the right. Each line has − / + and its amount. |
| Depot | Each drink automatically adds Fr. 2.– per cup, shown as one line "N × Depot". Wine bottles have no depot. |
| + Depot / − Depot | Separate buttons. − Depot is for returned cups ("M × Depot zurück"), also without an order: the app then shows the amount to pay out. |
| Bar (cash) | Shows the order and the total. Tap the notes/coins received, the app shows the change. |
| TWINT | Shows the order, the TWINT number in big digits and the message the guest must enter (default **PINGLU**). |
| Trinkgeld | Tips go into the till and are tracked automatically. Cash: "Rest = Trinkgeld" books the change as tip (or +1/+2). TWINT: +1/+2/+5 raises the amount the guest pays. Shown separately in the Abrechnung and CSV, never mixed into drink revenue. |
| Bargeld (💰) | Start money entered at setup. "Geld einlegen" / "Geld entnehmen" with a note. The header always shows how much cash should be in the till, turns red when it's too much (take money to the bank) and yellow when change runs low. Limits in ⚙. |
| Several Kassen | At the first start each device asks for its Kasse (Kasse 1, 2, …), **the name of the person** running it (required, shows on every CSV row and in the file name), TWINT number, TWINT message and number of cups received. ⚙ changes it. |
| Saving | Every sale is stored on the device immediately. Survives sleep mode, closing the app, empty battery and restart. |
| Abrechnung | Number of sales, cash, TWINT, total, depot, units per drink, **cup balance** (received, handed out, taken back, still with guests, should be in stock), list of all sales with Storno. |
| Export | CSV file (opens in Excel) via the share menu: Save to Files, AirDrop, mail. Works offline. |
| Test-Kasse | Switch at setup for practice. Striped banner, CSV marked TEST. "Test beenden" deletes all test data and starts the real Kasse. |
| Verkäufe 🧾 | List of all sales with Storno / undo. Storno'd sales stay visible and are not counted. |
| Reset 🔒 | In the Abrechnung. Asks for a security code, then deletes everything on that device. Guards against accidental taps only (the code is checked in the browser). |
| Kasse schliessen | Archives the sales on the device and starts a new empty Kasse. |
| Old devices | Plain ES5 JavaScript, no framework. Tested to parse as ES5, so it runs on iOS 9 (first iPad mini) and newer. |

## How it was built

- **One HTML file** (`index.html`) contains the price list, layout (CSS) and logic (JavaScript). No build step, no libraries, no server code.
- **Offline**:
  - `sw.js` is a *service worker* (iOS 11.3+ and all modern browsers). It stores all app files on the device on the first visit.
  - `app.appcache` is the older *AppCache* for iOS 9 to 11.2.
- **Storage**: the browser's `localStorage` on each device (sales, open order, settings). Devices do not talk to each other.
- **Home screen**: `manifest.webmanifest` and the icons make it look like a normal app when added to the home screen.
- **Tests**: `tests/app.test.js` drives the real app in a headless Chromium browser with [Playwright](https://playwright.dev) and checks prices, depot, cash/TWINT, tips, report, export, saving, offline mode and closing a Kasse (100 checks). GitHub Actions runs them on every push.
- Built with Claude (Anthropic) in December 2026, from the bar's price list (`Preisliste Iglu`), the drink order and the team meeting notes.

## Test link

https://cyhofe.github.io/pinglu-kasse/

## Use it on an iPad or phone

1. Connect the iPad to the internet once (e.g. phone hotspot).
2. Open the app address in **Safari**.
3. Tap **Share → Add to Home Screen**, then open it from the home screen once.
4. Fill in the setup (Kasse name, TWINT number, cups received, start money).
5. Turn off the internet. The app keeps working.
6. Recommended: **Settings → Display & Brightness → Auto-Lock → Never**.

Repeat for each iPad. Before the event, do a test with flight mode on.

### At the end of a shift or the event

1. **Abrechnung → Exportieren** on each iPad and save or AirDrop the CSV.
2. Check the cup balance and count the cash.
3. **Kasse schliessen** to start fresh.

CSV columns: `Kasse; Name; Bon; Datum; Zeit; Zahlart; Artikel; Menge; Einzelpreis; Betrag; Storniert`.

## Change prices or drinks

Open `index.html`. The **PREISLISTE** block is at the very top:

```js
var DEPOT = 2.00;
{ icon: "🍺", name: "Bier", size: "4 dl", price: 5, cups: 1, group: "bier" },
```

Keep names short (like on the Getränkekarte); the app shrinks long names to fit, but short ones stay bigger.

```js
```

- `price`: price in CHF without depot
- `cups`: cups per item (0 = no depot)
- `group`: `bier`, `wein`, `long`, `kafi`, `shot`, `soft`

After a change:

1. Raise the version in **both** `sw.js` (`VERSION`) and `app.appcache` (comment line), e.g. `pinglu-v1.2.1`.
2. Run the tests (see below), commit and push.
3. Open the app once on each iPad **while online**, close it and open it again to get the update.

## Repository layout

```
index.html           whole app incl. price list
sw.js                offline (service worker)
app.appcache         offline for old iPads
manifest.webmanifest, icon-*.png
README.md, CHANGELOG.md, package.json
tests/
  app.test.js        automated tests
  server.js          small local web server for tests and testing
.github/workflows/
  test.yml           runs tests on every push
  pages.yml          tests + publishes the app to GitHub Pages
```

## Run and test locally

Needs [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npx playwright install chromium
npm test          # runs all tests
npm start         # app on http://localhost:8000
```

Without Node: `python -m http.server 8000` in this folder.

## Hosting

- **GitHub Pages** (`pages.yml`): Settings → Pages → Source "GitHub Actions". On a free GitHub account this only works for **public** repositories. The app contains no secrets; the TWINT number is entered on the device and is not in the code.
- **Any static web host** or a laptop on the bar's hotspot works too: just serve the `` folder over http(s).

Note: the service worker needs **https** or `localhost`. Over plain http from a laptop, old-style AppCache or "keep the tab open" is the fallback.
