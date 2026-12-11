# Brashear Bulls Sim Racing

Leaderboard site for the Brashear High School Innovation Lab Assetto Corsa simulator.
Pages: **Leaderboard** (`index.html`), **Track Records** (`records.html`), **Racers** (`racers.html`).

Everything is built from one file: `data/lap-times.csv`.

---

## One-time setup (GitHub Pages)

1. Sign in at github.com and click **New repository** (the **+** at top right).
2. Name it, for example `brashear-sim-racing`. Set it to **Public** and click **Create repository**.
3. On the new repo page, click **uploading an existing file**.
4. Unzip `brashear-sim-racing.zip` on your computer. Open the folder and drag **everything inside it** (`index.html`, `records.html`, `racers.html`, `README.md`, and the `assets` and `data` folders) into the upload box. Click **Commit changes**.
5. Go to **Settings → Pages**. Under *Build and deployment*, set **Source** to *Deploy from a branch*, **Branch** to `main` and folder `/ (root)`. Click **Save**.
6. Wait 1–2 minutes and refresh. The site's address appears at the top of the Pages screen, usually
   `https://YOUR-USERNAME.github.io/brashear-sim-racing/`

> Opening `index.html` by double-clicking it on your computer shows a "data didn't load" message. That's normal: browsers block local files. Use the GitHub Pages link.

---

## Updating lap times (whenever you like)

1. In the spreadsheet, open the **Lap Times** tab and download it as **CSV**.
2. Rename the downloaded file to exactly **`lap-times.csv`**.
3. On GitHub, open the `data` folder and click **Add file → Upload files**. Drop in `lap-times.csv` (it replaces the old one) and click **Commit changes**.
4. The site updates within about a minute. Refresh the page to see it.

The track, car and preset menus fill in automatically from the laps, so adding a new car or track to the spreadsheet needs no change here.

### Privacy
- The site shows each student's name from the **Racer** column (first name + last name/initial, as typed on the Students tab). Only upload the Lap Times tab.
- Check the **Notes** column before exporting. It's in the CSV but isn't shown on the site.

### What counts
- Only laps with **Clean Lap = TRUE** count toward rankings and records.
- Invalid laps still show on a racer's "Recent laps" list, tagged *Invalid*.
- Rows whose Racer says "Not on Students tab", or whose Track or Car says "Unknown ID", are skipped. Fix them in the spreadsheet.

---

## Files

| File | What it does |
| --- | --- |
| `index.html` | Home page: animated Bulls logo with top racers' names floating by (no stats) |
| `leaderboard.html` | Leaderboard: pick track, car and preset, see the podium and full ranking |
| `standings.html` | Overall points: every racer's total, with their position and points in each race |
| `records.html` | Fastest clean lap on each track, plus the best time in each car |
| `cars.html` | The garage: every car with its photo; tap one for its records on each track |
| `racers.html` | Every racer; `racers.html?r=NAME` shows that racer's PBs and recent laps |
| `assets/style.css` | Black & yellow theme (colors are at the top of the file) |
| `data/cars.csv` | Which photo goes with which car (by keyword), plus each car's description |
| `assets/logo.png`, `assets/favicon.png` | Brashear Bulls logo (header and browser tab) |
| `assets/app.js` | Reads the CSV and builds the pages |
| `data/lap-times.csv` | Your lap data (starts with sample laps; replace it) |

---

## Car photos

Photos live in `assets/cars/` and are matched to cars by a keyword in `data/cars.csv`:

```
Keyword,Photo,Description
miata,miata.jpg,"130bhp, 152Nm, 1040kg, 197+ km/h - Optimal temp"
civic,civic.jpg,
```

Any car whose name contains the keyword uses that photo, so "Mazda Miata NA '90" shows `miata.jpg`.
To add a car: upload its photo to `assets/cars/` and add a line to `data/cars.csv`.
File names on GitHub are case-sensitive: `miata.jpg` and `Miata.JPG` are different files.
