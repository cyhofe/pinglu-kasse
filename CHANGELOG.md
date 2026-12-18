# Changelog

## 1.13.1 – 2026-12-18
- "Als App installieren" prompt shows again on first opening in the browser, also after switching to full screen. The install button no longer triggers full screen.

## 1.13.0 – 2026-12-18
- Drink buttons: icon on top, name below, no price (price shows in the order list). Same icon and name size on all buttons; long words break with a hyphen (Jäger-meister).
- Column count chosen so the names are as big as possible; smaller bottom part on short phones (iPhone SE, small Android).
- Full screen on phones/tablets at the first tap (Android, iPad); installed app opens full screen.

## 1.12.2 – 2026-12-18
- Shots order as on the card: Aprikose, Nussliquör, Flying Hirsch, Jägermeister, Diverse Shots (Flying Hirsch now red like the shots).

## 1.12.1 – 2026-12-18
- Jägermeister moved right after Flying Hirsch (keeps its red shot colour). Buttons now follow the drink table order exactly.

## 1.12.0 – 2026-12-16
- Fröschli now 5.–.
- Shorter drink names, same as the printed Getränkekarte (Wiisswii, Fläsche Wii, Chrüter, Aprikose, …).
- Names shrink automatically until they fit their button; on small phone buttons the icon moves next to the name.
- Flyer look: Fredoka font (embedded, works offline), night-blue header with orange line, "PIN" in yellow, outlined buttons, prices in light yellow.

## 1.11.0 – 2026-12-14
- Order list has a fixed size on phones: drink buttons never shrink while ordering.
- Order list in tap order; after each tap it scrolls to the newest drink and highlights the changed line.

## 1.10.0 – 2026-12-14
- Hint bar "Als App speichern" when opened in a normal browser tab (iPhone/iPad: steps via Teilen; Android: Installieren button). Hidden when opened from the home screen; can be closed.
- Phone header shows "Kasse · Name" in full.

## 1.9.0 – 2026-12-14
- Person name (who runs the Kasse) is required at setup, changeable in ⚙ for shift changes.
- Shown in the header, Abrechnung and sales list; stored on every sale; CSV has a "Name" column on every row; file name PINGLU_<Kasse>_<Name>_<date>.csv.

## 1.8.0 – 2026-12-14
- 🧾 Verkäufe: own screen (header button and in Abrechnung) with all sales, Bar/TWINT badge, items, total, Storno and undo. Storno'd sales stay visible, marked STORNIERT, not counted.
- 🔒 Reset in the Abrechnung: with security code deletes everything on the device (sales, archives, cash movements, settings).
- CSV: row "Becher erhalten" per Kasse for combining several Kassen.

## 1.7.0 – 2026-12-14
- Test-Kasse: switch at setup. Striped banner "TEST-KASSE", sales marked TEST in the CSV. "Test beenden" deletes all test data (not archived) and opens setup for the real Kasse.

## 1.6.0 – 2026-12-14
- New drink: Fröschli (Grüene + Pfefferminztee, heiss), 7.– + Depot. Group "Kafi" renamed "Heiss".
- More distinct colours per group.
- TWINT: number always shown as 079 xxx xx xx; message (PINGLU) on its own line.
- Cash screen: "Passend" as a wide button, tip buttons smaller ("Rest", +1, +2, 0), phone layout fixed.

## 1.5.0 – 2026-12-14
- Smartphone layout: compact header, smaller order list, drinks still all on one screen. Works on iPhone and Android.

## 1.4.0 – 2026-12-14
- Cash drawer (💰 in the header): start money at setup, "Geld einlegen" / "Geld entnehmen" with note, live amount that should be in the till.
- Warnings when the till has too much cash (take money to the bank) or too little (refill change). Limits set in ⚙ (default 1500 / 100).
- Drawer in the Abrechnung and in the CSV (Startgeld, Geld eingelegt, Geld entnommen).

## 1.3.0 – 2026-12-14
- Tips (Trinkgeld): on cash "Rest = Trinkgeld" books the change as tip, +1/+2 buttons; on TWINT +1/+2/+5 raises the amount to pay.
- Abrechnung shows revenue without tips, tips cash / TWINT, cash that should be in the till and TWINT received. Tips are in the CSV.

## 1.2.0 – 2026-12-14
- Cup balance (Becher-Bilanz) in the Abrechnung: cups received, handed out, taken back, still with guests, should be in stock.
- Cups received can be entered at setup; deliveries can be added during the event.
- Automated tests (52 checks) and GitHub Actions for tests and GitHub Pages.

## 1.1.0 – 2026-12-14
- All drinks with icons on one screen (buttons resize to fit, no scrolling).
- Order list with − / + per line, one Depot line (number of cups) and a Depot zurück line.
- Separate + Depot and − Depot buttons.
- Offline fallback (AppCache) for old iPads, export works offline.

## 1.0.0 – 2026-12-14
- First version: drinks with automatic depot, depot return, cash with change, TWINT with number and message, several Kassen, sales log with Storno, Abrechnung, CSV export, close Kasse, offline mode.
