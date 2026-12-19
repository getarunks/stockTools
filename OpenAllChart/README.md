# OpenAllChart

A small set of browser tools for working through Indian stocks quickly:

- open ChartInk charts for a whole list of stocks, in batches of tabs
- pull **today's NSE 52-week highs** into that list with one bookmark click
- keep stocks in three stage lists (**Initial**, **Consolidation**, **Ready**) saved in a Google Sheet, with each stock's market cap colour-coded by size
- see **fundamentals** for any stock (results, growth, ratios, cash flow, shareholding) with charts, using Business Standard's data
- a **US version** for Nasdaq stocks, run on your own Mac (see [US stocks](#us-stocks))

**Live page:** https://getarunks.github.io/stockTools/OpenAllChart/OpenAllChartInk.html
(the old address, `stockTools/OpenAllChartInk.html`, forwards here)

Everything runs in your browser. There is no server of our own: the pages are static files on GitHub Pages, the lists live in your Google Sheet, and market data is read from NSE's and Business Standard's own websites.

---

## Contents

1. [Files](#files)
2. [One-time setup](#one-time-setup)
3. [Daily use](#daily-use)
4. [How it works](#how-it-works)
5. [Updating](#updating)
   - [The website](#1-the-website-html-and-js-files)
   - [The Google Sheet script](#2-the-google-sheet-script)
   - [The Business Standard ID list (quarterly)](#3-the-business-standard-id-list-quarterly)
   - [Stocks missing from the ID list (any time)](#4-stocks-missing-from-the-id-list-any-time)
   - [When to drag bookmarks again](#5-when-to-drag-bookmarks-again)
6. [Troubleshooting](#troubleshooting)
7. [Data notes and limits](#data-notes-and-limits)
8. [Reference: bs_company_ids.json](#reference-bs_company_idsjson)
9. [US stocks](#us-stocks)

---

## Files

| File | What it is |
|---|---|
| `OpenAllChartInk.html` | The main tool page: open charts in batches, 52W highs, My lists, setup. |
| `fundamentals.html` | The fundamentals page for one stock. Opened by the **📊 Fundamentals** bookmark. |
| `bs_ids.js` | Shared code used by both pages: NSE symbol → Business Standard ID lookups, suggestions, remembering new IDs, building an updated ID file. Must stay next to the two pages. |
| `bs_company_ids.json` | NSE symbol → Business Standard company ID, for NSE main-board and SME stocks. Rebuilt quarterly. |
| `update_bs_data.py` | Rebuilds `bs_company_ids.json` from fresh downloads (see [quarterly update](#3-the-business-standard-id-list-quarterly)). Python 3, standard library only. |
| `StockListsSheet.gs` | The Google Apps Script that stores **My lists** in your Google Sheet. Google runs the copy you paste into the Sheet; this file is the reference copy. |
| `OpenAllChartUS.html` | The US tool page (Nasdaq 52-week highs, charts on Finviz / StockCharts / TradingView, My US lists). Runs through `us_server.py`, see [US stocks](#us-stocks). |
| `us_server.py` | Small local server for the US page: serves it on your Mac and hands it the newest Barchart CSV from Downloads. Python 3, standard library only. |
| `Start_US_tool.command` | Double-click (Mac) to start `us_server.py` and open the US page. |
| `data_raw/` | Your quarterly downloads for `update_bs_data.py`. **Not committed** (see `.gitignore` at the repo root). |
| `../img/background.png` | Background picture, shared with the other tools in this repo. |

---

## One-time setup

Do these once per computer and browser. Settings are kept per site in Chrome, so they carry over when files move between folders on the same site.

### 1. Allow pop-ups

The tool opens many tabs per click, and Chrome allows only one per click unless pop-ups are allowed.

- Open the live page, paste a few symbols, click **2. Open ChartInk links**.
- Click the blocked pop-up icon at the right of the address bar → **Always allow pop-ups** → click **Start Over** and try again.
- Do the same on **nseindia.com** and **business-standard.com** the first time their bookmarks open a tab.

### 2. Connect the Google Sheet (for My lists)

1. Create a Google Sheet (`sheets.new`), for example "Stock lists".
2. In the Sheet: **Extensions → Apps Script**. Replace everything with the contents of `StockListsSheet.gs` and save.
3. **Deploy → New deployment** → gear next to "Select type" → **Web app**. Set **Execute as: Me** and **Who has access: Anyone** → **Deploy**.
4. Authorize with your account. If Google says it hasn't verified the app: **Advanced → Go to (project) (unsafe)**. It is your own script.
5. Copy the **Web app URL** (ends in `/exec`). On the tool page open **Setup** under My lists, paste it in step 5 and click **Save**.

Keep that URL private: anyone with it can read and change your lists. It is saved only in your browser, never in this repo. To find it again: Sheet → **Extensions → Apps Script → Deploy → Manage deployments**.

### 3. Add the three bookmarks

Show the bookmarks bar (Chrome: **Cmd+Shift+B**), then drag each button from the tool page onto it:

| Bookmark | Where to drag it from | Used on | What it does |
|---|---|---|---|
| **NSE 52W → Tool page** | Settings row → "One-time setup: the NSE 52W bookmark" | NSE's 52-week-high page | Sends today's full 52W-high list back to the tool page and closes the NSE tab. |
| **★ Add to my list** | My lists → Setup, step 6 (after saving the Sheet URL) | Any ChartInk chart | Adds the stock to a stage, moves it, or removes it. |
| **📊 Fundamentals** | My lists → Setup, last step | A company's page on Business Standard, or the tab opened by **Update market caps** | Reads the company's figures and opens `fundamentals.html` with them. On the **Update market caps** tab, reads the market cap of every stock in your lists instead. |

---

## Daily use

### Open charts for a list of stocks

1. Paste symbols into **Stocks** (spaces, or commas if you untick "Separated by space"). Extra spaces are ignored.
2. Click **2. Open ChartInk links**. Each click opens the next batch (default 15, change **Per click**).
3. The status shows "Opened 30 of 87", what opened this click and what is next. **Start Over** begins again. A new or edited list restarts automatically. **Start index** lets you begin part-way.

### Today's 52-week highs

1. Click **1. Get today's 52W highs**. NSE's page opens in a new tab.
2. When it has loaded, click the **NSE 52W → Tool page** bookmark there. The NSE tab closes and the list appears in **Stocks** ("Loaded 87 52-week-high stocks from NSE").
3. Click **2. Open ChartInk links** to go through them.

### My lists (stages)

- On a ChartInk chart you like, click **★ Add to my list** and pick **Initial**, **Consolidation** or **Ready**. Clicking it on a stock already in a list lets you move or remove it.
- On the tool page, **My lists** shows the three stages. SME stocks (NSE Emerge) are marked **(SME)** after the name. Hover over a stock's name to see when it was added and since when it has been at its stage. Use **Move to…**, **×** (remove) and **Open charts** (opens that stage's charts in batches). The panel refreshes when you return to the tab.
- Each stock shows its **market cap** after the name, e.g. `TCS ₹9.6 L Cr`, `₹12.3K Cr`, `₹850 Cr`, coloured by size:
  - **amber**: under ₹1,000 Cr
  - **green**: ₹1,000–10,000 Cr
  - **blue**: above ₹10,000 Cr
  - **grey**: the figure is more than 30 days old

  Hover over it for the exact figure and its date. A stock shows no figure until one has been read (see below).
- **Where market caps come from** (saved only for stocks in your lists):
  - whenever the **📊 Fundamentals** bookmark shows a stock that is in your lists, its market cap is saved;
  - adding a stock with the stage buttons on the fundamentals page saves its market cap with it;
  - **Update market caps** (My lists) refreshes all of them at once: it opens Business Standard in a new tab; click the **📊 Fundamentals** bookmark there. It reads each stock's market cap (one small request per stock, about half a second apart), saves them, and closes the tab. Stocks without a Business Standard ID are skipped.
- The lists are rows in the Sheet's **Lists** tab (Symbol, Stage, Added, Stage since, Market cap (Cr), Market cap date); you can edit them there too. Removing a stock removes its market cap.

### Fundamentals

1. Click **📊** next to a stock in My lists. Its Business Standard page opens.
2. Click the **📊 Fundamentals** bookmark. A new tab shows its fundamentals, and the Business Standard tab closes by itself. (Chrome only lets a page close tabs that a page opened, so a Business Standard tab you opened yourself stays open.)

You can also use the bookmark on any Business Standard company page you find yourself.

The page shows:

- an **SME · NSE Emerge** badge for SME stocks (hover for what that means); for them the quarterly section explains that SME companies report half-yearly
- price, day's change, 52-week range; links to ChartInk, Business Standard, Screener.in and the company website; buttons to set its stage in My lists
- key numbers: market cap, P/E, P/B, EPS (TTM), book value, dividend yield
- **Quarterly results** (last 10 quarters): revenue, net profit and EPS growth vs the same quarter a year earlier; charts; a table with operating margin
- **Yearly results** (10 years): 3- and 5-year sales and profit growth (CAGR); charts
- **Ratios** (10 years): ROE, ROCE, margins, debt to equity, interest coverage. Banks get bank ratios instead: ROE, return on assets, net interest income, credit-deposit ratio, cost-to-income
- **Cash flow and shareholding**: cash from operations vs net profit; promoter, foreign and domestic institution holding by quarter
- **Returns and peers**: returns vs Nifty over 1 week to 3 years; peer companies

**Consolidated / Standalone** switches instantly (a greyed-out button means Business Standard has no figures of that type). Every chart has a **Table** button. Reloading the tab keeps the data; for fresher figures, click the bookmark again on the Business Standard page.

---

## How it works

```
                    ┌──────────────────────────────┐
                    │ OpenAllChartInk.html         │  GitHub Pages (static files)
                    │ fundamentals.html, bs_ids.js │
                    │ bs_company_ids.json          │
                    └───────┬─────────────▲────────┘
     lists (add/move/list)  │             │ list of 52W highs      fundamentals data
                            ▼             │ (via bookmark)          (via bookmark)
           ┌────────────────────┐   ┌─────┴──────────┐     ┌──────────────────────────┐
           │ Google Sheet +     │   │ nseindia page  │     │ business-standard page   │
           │ StockListsSheet.gs │   │ + NSE 52W      │     │ + 📊 Fundamentals        │
           └────────────────────┘   │   bookmark     │     │   bookmark               │
                    ▲               └────────────────┘     └──────────────────────────┘
                    │ add / move / remove
           ┌────────┴───────────┐
           │ ChartInk chart +   │
           │ ★ Add to my list   │
           └────────────────────┘
```

**How the 📊 Fundamentals bookmark finds the fundamentals page.** It asks the page that opened its Business Standard tab (the tool page, or a fundamentals page via one of its links) for the fundamentals page's address, and accepts the answer only from the live site or `localhost`. With no answer it uses the live page. That is how one bookmark serves both.

**Why bookmarks?** Browsers stop a page on one site from reading data from another site unless that site allows it, and NSE and Business Standard don't. They also block requests from servers such as Google's (Business Standard returns *HTTP 403* to Google Apps Script). A bookmark runs *on their own page*, where their data is allowed, and hands it to our page:

- **NSE 52W → Tool page** reads NSE's 52-week-high data on NSE's page and sends it to the tool page tab that opened it.
- **📊 Fundamentals** reads the company's consolidated and standalone figures on Business Standard's page (one request each, like the page itself does), opens `fundamentals.html` and sends them over.
- **★ Add to my list** reads the symbol from the ChartInk address and saves it through your Sheet's web app.

**Business Standard IDs.** Business Standard identifies companies by a number (TCS = 5400), not by NSE symbol. `bs_company_ids.json` maps symbols to those numbers so 📊 can open the right page: `https://www.business-standard.com/markets/<anything>-share-price-<ID>.html` redirects to the company.

---

## Updating

### 1. The website (HTML and JS files)

GitHub Pages publishes the `master` branch automatically.

1. Change files in your clone.
2. **Test locally** (optional). From the **repo root** (so `../img` works):
   ```
   cd ~/Desktop/Ammi/Stock/github/stockTools
   python3 -m http.server 8000
   ```
   Open http://localhost:8000/OpenAllChart/OpenAllChartInk.html. Opening the files directly (`file://`) doesn't work fully: Chrome blocks them from reading `bs_company_ids.json`. Local pages keep their own settings, so paste the Sheet URL in **Setup** once for `localhost`. The same bookmarks work for both: the 📊 Fundamentals bookmark opens the local fundamentals page when its Business Standard tab was opened from a local page, and the live one otherwise.
3. Commit and push:
   ```
   git add <files>
   git commit -m "What changed"
   git push
   ```
4. Wait 1–2 minutes (repo **Actions** tab → "pages build and deployment" shows a green tick), then reload the live page with **Cmd+Shift+R**.

If you change `bs_ids.js`, also raise the version number where both pages load it (`<script src="bs_ids.js?v=2">` in `OpenAllChartInk.html` and `fundamentals.html`, e.g. to `v=3`). Otherwise browsers may keep using their saved old copy with the new pages, which shows errors such as "BsIds.isSme is not a function".

### 2. The Google Sheet script

Google runs the version you last **published**, not what is in the editor.

1. Sheet → **Extensions → Apps Script**. Replace everything with the new `StockListsSheet.gs`, save.
2. **Deploy → Manage deployments** → select the web app → **pencil (Edit)** → **Version: New version** → **Deploy**. Approve any permission screen.
3. The web app URL stays the same, so nothing else changes.

Avoid **New deployment** for updates: it creates a second web app with a **new URL**. If that happens, either edit the original deployment instead, or paste the new URL into **Setup** and drag **★ Add to my list** again.

### 3. The Business Standard ID list (quarterly)

Once a quarter (or after a busy listing season), rebuild `bs_company_ids.json` so new listings, renamed symbols and renamed companies are covered.

**Step 1. Download 8 files into `OpenAllChart/data_raw/`.** In Chrome, right-click each link → **Save link as…**, keep the names:

| File | Link |
|---|---|
| Business Standard sitemap 1–5 | https://www.business-standard.com/sitemap/market-stock-sitemap-1.xml (and `-2` to `-5`) |
| NSE main-board symbols and company names | https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv |
| NSE SME (Emerge) symbols and company names | https://nsearchives.nseindia.com/emerge/corporates/content/SME_EQUITY_L.csv |
| NSE symbol changes | https://nsearchives.nseindia.com/content/equities/symbolchange.csv |

If an NSE link won't download directly, use the same files from NSE's [Securities available for Trading](https://www.nseindia.com/market-data/securities-available-for-trading) page ("Securities available for Equity segment", "Securities available for trading in SME" and "Changes in Symbols"). The sitemap list itself is at https://www.business-standard.com/sitemap/market-sitemap.xml in case the number of files changes; the script reads every `market-stock-sitemap-*.xml` it finds.

**Step 2. Run the script:**
```
cd ~/Desktop/Ammi/Stock/github/stockTools/OpenAllChart
python3 update_bs_data.py
```

**Step 3. Read the report:**
```
NSE symbols:                     2648  (main board 2648, SME not included: SME_EQUITY_L.csv not in data_raw)
Business Standard companies:      6197
Symbols with an ID:               2641  (name 2616, previous 22, renamed 3)
Symbols without an ID:               7  (the page will suggest matches)
Previous pairs no longer on NSE:  4845  (delisted or merged; dropped)
Conflicts to check:                  1
```

(This example is from the first run, before the SME list was added. With `SME_EQUITY_L.csv` in `data_raw`, the first line shows the SME count too.)

| Line | Meaning |
|---|---|
| **name** | NSE company name matched exactly one Business Standard company name. |
| **previous** | Kept from the previous file (Business Standard IDs don't change). |
| **renamed** | Previous pair carried to a new NSE symbol using `symbolchange.csv`. |
| **confirmed** | IDs you added through the page's "Download updated bs_company_ids.json" (or by hand). Never overwritten, and kept even if the symbol is on neither NSE list. |
| **without an ID** | No safe match. The fundamentals page suggests likely companies for these (see below). |
| **no longer on NSE** | Old pairs for symbols NSE no longer lists. Dropped. |
| **Conflicts** | The name match and the previous pair disagree. The name match is used. |

**Checking conflicts.** Each conflict shows both candidates. Usually the name match is right (the symbol now belongs to a different company, like SUNSHINE: once Johnson Pharmacare, now Sunshine Pictures). To check one, open `https://www.business-standard.com/markets/x-share-price-<ID>.html` for each ID and see which company has that NSE symbol. If the previous pair is right, add it to `"confirmed"` in `bs_company_ids.json` and run the script again. Details of conflicts, unmatched symbols and dropped pairs are in `data_raw/last_report.json`.

**Step 4. Test and commit:**
```
python3 -m http.server 8000      # from the repo root; try 📊 on a recent listing
git add OpenAllChart/bs_company_ids.json
git commit -m "Quarterly refresh of Business Standard IDs"
git push
```

**How matching works.** Names are compared after tidying both sides: lower case, punctuation removed, "Limited"/"Ltd", a trailing "Share" (Business Standard adds it to many names), "and"/"the"/"of" ignored, common abbreviations unified (Corporation/Corpn, Industries/Inds, …), plurals and spaced initials ("A K" = "AK") treated alike, and words joined or split ("El Cid" = "Elcid"). Only a match to exactly **one** company counts. When two NSE symbols share a company name (ordinary and **DVR** shares, such as FEL and FELDVR), names can't tell them apart, so those keep their previous pairs. Existing confirmed pairs are never changed. A quarterly run builds on the previous file.

### 4. Stocks missing from the ID list (any time)

Between quarterly refreshes, a new listing may not be in `bs_company_ids.json`:

1. Click **📊** for the stock. Instead of Business Standard, `fundamentals.html` opens with **likely matches** (it compares the stock's NSE company name with Business Standard's names), plus a "Search Business Standard" link.
2. Open the right company and click the **📊 Fundamentals** bookmark. The fundamentals appear, and the browser **remembers** that symbol → ID (Business Standard's own data gives the NSE symbol, so this is reliable). 📊 now goes straight to it in this browser.
3. The tool page then shows a yellow note: **"N stocks found on Business Standard that are not in bs_company_ids.json yet"** → **Download updated bs_company_ids.json**. Replace `OpenAllChart/bs_company_ids.json` with the download, commit and push. Those stocks are recorded as **confirmed**, and the note disappears once the committed file has them.

This also fixes a renamed symbol: using the bookmark on that company's page remembers its current symbol.

### 5. When to drag bookmarks again

| Change | NSE 52W → Tool page | ★ Add to my list | 📊 Fundamentals |
|---|---|---|---|
| Pages moved to another folder or site | no | no | **yes**, if the live address changes (it is the bookmark's default) |
| Market cap update and single live/local bookmark (December 2026) | no | no | **yes**, once; then delete any older 📊 Fundamentals bookmarks |
| New Sheet web app URL (a "New deployment") | no | **yes** | no |
| Bookmark code changed in a commit | yes, if that bookmark changed | yes, if changed | yes, if changed |
| Switching between localhost and the live site | no | no | no (one bookmark works for both) |

To replace one: drag the new button from the tool page, then right-click the old bookmark → **Delete**.

---

## Troubleshooting

| What you see | Cause and fix |
|---|---|
| Only one chart tab opened | Pop-ups are blocked. Allow them for the page, click **Start Over**, try again. |
| "Chrome blocked the NSE tab" / "Chrome blocked the new tab" | Allow pop-ups for the tool page / for business-standard.com. |
| NSE bookmark: "This tab was not opened from your tool page" | Open NSE with **1. Get today's 52W highs** so it can send the list back. The bookmark copied the list to the clipboard instead; paste it into **Stocks**. |
| My lists: "Not set up yet" or "Could not load your lists" | Save the Sheet web app URL in **Setup** (each browser, and separately for localhost). Check it ends in `/exec`. |
| My lists: "Unknown action" | The deployed Sheet script is older than the page expects: [publish a new version](#2-the-google-sheet-script). |
| 📊 opens suggestions instead of Business Standard | The stock isn't in `bs_company_ids.json` yet: [see above](#4-stocks-missing-from-the-id-list-any-time). |
| Fundamentals: "Waiting for data…" then "No data arrived" | Click the **📊 Fundamentals** bookmark again on the Business Standard page, leaving the new tab open until it loads. |
| Fundamentals bookmark: "Open a company's page on Business Standard" | It works on a company's share price page (address contains `share-price-<number>`), not on news or index pages. |
| Fundamentals bookmark: "Could not read fundamentals: HTTP …" | Business Standard refused or changed its data service. Try again later; if it persists, the bookmark needs updating. |
| Fundamentals open the live page while testing locally (or the other way round) | The bookmark opens the fundamentals page of whichever page opened the Business Standard tab, and the live page if Business Standard was opened some other way (typed in, a bookmark). Open Business Standard from the 📊 button or a link on the page you are testing. If it still happens, drag the 📊 Fundamentals bookmark again: an older copy has a fixed address. |
| Update market caps: "Start from the Update market caps button…" | The bookmark was clicked on a Business Standard tab not opened by the button. Click **Update market caps** on the tool page and use the tab it opens. |
| Update market caps: "Your tool page did not answer" | The tool page tab was closed or reloaded. Click **Update market caps** again. Also check your 📊 Fundamentals bookmark is the current one (drag it again from Setup). |
| "Could not save market caps: Unknown action" | The deployed Sheet script is older: [publish a new version](#2-the-google-sheet-script) of `StockListsSheet.gs`. |
| A stock never shows a market cap | It has no Business Standard ID yet, or Business Standard has no figure for it. Open its fundamentals once to check. |
| EPS growth negative while profit grows strongly | Usually a **bonus issue or split**: Business Standard keeps EPS as reported, not adjusted. Compare the implied share count (net profit ÷ EPS) before and after; trust net profit growth. Example: Cupid's 4:1 bonus (record date 9 March 2026) made its share count five times larger. |

---

## Data notes and limits

- **Unofficial data.** Fundamentals come from Business Standard's unpublished data service and the 52W list from NSE's website. Either can change or stop working without notice, and figures can lag results by a few days. Cross-check anything important on Screener.in or company filings.
- **Light use only.** Each 📊 Fundamentals click makes two requests (consolidated and standalone), the same as visiting the page.
- **EPS is not adjusted** for bonuses or splits, in quarterly or yearly figures. Growth tiles and charts can show false drops around such events.
- **Net profit** uses profit after minority interest where available (the profit that belongs to the company's shareholders).
- **SME stocks report half-yearly,** so their fundamentals page usually has yearly results and ratios but no quarterly section. Business Standard may also have only standalone figures for them.
- **Settings are per browser and per site:** the Sheet URL, IDs remembered between refreshes, and opened fundamentals live in the browser where you used them.
- **This is a research aid, not investment advice.**

---

## Reference: bs_company_ids.json

```json
{
  "version": 2,
  "built": "2026-12-12",
  "about": "NSE symbol -> Business Standard company ID. Built by update_bs_data.py; see that file.",
  "ids":          { "TCS": "5400", "AARTIPHARM": "75909", "...": "..." },
  "confirmed":    { "SYMBOL": "ID" },
  "nseUnmatched": { "SYMBOL": "NSE company name" },
  "bsUnmatched":  { "ID": "Business Standard company name" },
  "sme":          [ "SHETHJI", "..." ]
}
```

| Key | Used for |
|---|---|
| `ids` | Every symbol with an ID. What 📊 uses. |
| `confirmed` | Pairs you confirmed through the page; the rebuild keeps them as they are. You can add pairs here by hand, then run the script. |
| `nseUnmatched` | NSE symbols without an ID, with their company names (for suggestions). |
| `bsUnmatched` | Business Standard companies not linked to any symbol (candidates for suggestions). |
| `sme` | Symbols from NSE's SME list (and not on the main board). Used for the (SME) tag and badge. Updated by each rebuild, so a company that moves to the main board loses the tag. |

The pages also accept the older flat format (`{"TCS": 5400, …}`), and the script reads either format as the previous file.

---

## US stocks

`OpenAllChartUS.html` does the same daily job for **Nasdaq** stocks:

- **52-week highs** come from Barchart's *Nasdaq 52-Week New Highs* page, using Barchart's own **Download** button (a CSV file).
- **Charts** open on the site you pick in **Charts on:**: Finviz (the default: candles, volume and the 20/50/200-day moving averages with no setup), StockCharts or TradingView. The page remembers your choice. A free StockCharts account can't keep your own chart settings; saving a default chart style needs a paid membership.
- **My US lists** (Initial / Consolidation / Ready) are kept in the same Google Sheet, in a separate tab called **US Lists**.
- **📊** opens the stock on Finviz for fundamentals.

Unlike the India page, the US page runs **on your own Mac** rather than on GitHub Pages. A web page cannot read your Downloads folder on its own, so a small local program, `us_server.py`, does that for it.

### Starting it

- Double-click **`Start_US_tool.command`** in the `OpenAllChart` folder. A Terminal window opens and the page opens in your browser at `http://127.0.0.1:8001/OpenAllChartUS.html`. Leave the Terminal window open while you use the page, and close it when you are done.
- Or, in Terminal: `python3 us_server.py` from the `OpenAllChart` folder.

**The first time only:**
1. macOS may need permission to run the starter. In Terminal, run
   `chmod +x Start_US_tool.command` from the `OpenAllChart` folder.
   If macOS then says it "cannot be opened", right-click it, choose **Open**, then **Open** again.
2. Allow pop-ups for `127.0.0.1:8001` in Chrome (the same way as for the India page).
3. Connect the Google Sheet: update the Sheet's script (see below), then paste your **Web app URL** under *Setup: Google Sheet* on the US page. It is the same URL as on the India page. The US page needs its own copy because it runs at a different address, and browsers keep saved settings separately for each address.

### Daily use

1. After the US market closes, click **1. Get today's Nasdaq 52W highs**. Barchart's page opens; click **Download** there. A free Barchart account allows **one download a day**.
2. Chrome saves the file to Downloads as `nasdaq-52-week-new-highs-MM-DD-YYYY.csv`. The page notices it within about 10 seconds and loads it. You don't need to choose the file.
3. Use the **filters** to drop stocks you would not trade. The defaults are price at least **$10**, volume at least **300,000** shares, and at most **5%** below the 52-week high. Your filter settings are remembered.
4. **Mkt cap** is filled in from your Google Sheet a few seconds after the list loads (the first time, about 20 seconds). It uses the same size colours as My US lists. A dash means Google Finance has no figure for that ticker. Sort by clicking a column heading. **New highs** is how many new 52-week highs the stock has made recently, so a high number means it keeps making them.
5. Click **2. Open charts** to open the passing stocks in batches (**Per click**), in the table's order.
6. Use **Add to…** on a row to put a stock in one of your US lists. Stocks already in a list show their stage next to the symbol.

If the page shows a list from an earlier day, it says so in orange.

### What us_server.py does, and does not do

- It listens on `127.0.0.1` only, so other computers on your network cannot reach it. It also refuses requests that are not addressed to `127.0.0.1` or `localhost`.
- It serves the files in the `OpenAllChart` folder, except `.py` files.
- From Downloads it reads **only** files named `nasdaq-52-week-new-highs-MM-DD-YYYY.csv` (including Chrome's `... (1).csv` copies). It picks the one with the newest date in its name. When two files have the same date, it picks the one saved last.
- It never changes, moves or deletes anything. Old Barchart files can stay in Downloads, or you can delete them yourself.
- Options: `--port 8001`, `--downloads /some/other/folder`, `--no-browser`.

### Without the server

If you open the page some other way (for example straight from the file, or from GitHub Pages), it can't see Downloads. In that case, open **Other ways to load a list**, then choose the CSV file by hand or paste tickers. Pasted tickers have no price or volume data, so the filters don't apply to them.

### Market caps in My US lists

When you add a stock, the Sheet script puts a `GOOGLEFINANCE(symbol, "marketcap")` formula in its row in the **US Lists** tab, so Google keeps the figure current. The page shows it as $850M, $3.9B or $1.2T, coloured by size:

| Size | Colour |
|---|---|
| under $2B (small cap) | amber |
| $2B to $10B (mid cap) | green |
| above $10B (large cap) | blue |

A newly added stock may show no market cap for a minute, until Google fills in the formula. If a ticker is not on Google Finance, it shows none.

### Market caps in the 52-week-highs table

Barchart's free download has no market cap column. Instead, the page sends the list's symbols to your Sheet, which keeps a `GOOGLEFINANCE` formula for each one in a third tab, **US Market caps**, and sends the figures back. Symbols nobody has asked about for 60 days are removed from that tab, so it stays small. Without the Sheet set up, the column stays empty.

### Updating the Sheet script for US lists

US support is in the same `StockListsSheet.gs`. The US page sends `market=us` with every call, and the India page's calls are unchanged. After pulling a new version:
1. In the Sheet, open **Extensions → Apps Script**. Select all of the old code, delete it, paste in all of `StockListsSheet.gs`, and save.
2. Click **Deploy → Manage deployments → ✏️ (Edit) → Version: New version → Deploy**. Do **not** use *New deployment*, which would give you a new URL.

If the US page says *"the Sheet script is an older version"*, this step has not been done yet.
