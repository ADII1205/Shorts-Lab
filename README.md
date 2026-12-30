# Shorts Lab

**[Open the live demo on Vercel ↗](https://shorts-lab-theta.vercel.app/)**
**Private, browser-based conversion analytics for short-form video.**

![Shorts Lab analytics dashboard showing sample data](docs/analytics-dashboard.png)

Shorts Lab compares video performance on **subscribers per 1,000 covered views**, not just reach. The demo uses invented data. Imported data is processed in browser memory, is not persisted, and is never sent to a server by the app.

## Try locally

Requires Python 3 and Node.js 22 for development verification. No dependencies are required to run the app.

    npm start
    # Open http://127.0.0.1:8080/
    npm test

On Windows, if the `npm start` script cannot find `python3`, start the same local server directly in PowerShell:

    py -3 -m http.server 8080 --bind 127.0.0.1

Then open http://127.0.0.1:8080/. The command serves the repository root just like the npm script.

Serve the repository root on any static host; there is no build command, environment variable, API key, or backend. Serve with HTTP(S), not by opening the HTML as a file; the app uses browser modules.

## Import a report

In YouTube Studio analytics, export a **video-level** table as CSV. If comparing only Shorts, select a Shorts-only source report first; title text and duration do not prove content type. Unzip a download first if needed. Use the table with one row per video, not by-date chart data.

| Column | Meaning |
|---|---|
| Views | Required: nonnegative integer |
| Video title or Content | Required: video title or content ID |
| Subscribers / Net subscribers / Subscribers gained | Optional; signed integer, and blanks remain unknown |
| Duration / Duration (seconds) | Optional; accepts seconds or MM:SS/HH:MM:SS |
| Hook / Topic | Optional custom tags added to the CSV by the creator |

The importer handles UTF-8 BOM, comma/semicolon/tab delimiters, quoted values, embedded newlines, and common English header aliases. It skips totals, duplicate video IDs, and visibly reports malformed data rows. Localized headers and split reports are not mapped or merged automatically.

## Read the result

The group conversion rate is **1,000 × sum of recorded subscribers ÷ views on rows with a subscriber value**. This is a pooled, view-weighted rate, not the mean of the video-level rates. Blank subscriber cells are excluded from both components; zero covered views yields no rate. The workspace labels gains separately when only the explicit “Subscribers gained” column exists. A sample under 500 covered views or three measured videos is flagged. A high ratio based on a tiny or cherry-picked sample is not a reliable forecast. The data cannot show whether a topic or hook *caused* conversion.

The detail table keeps searchable, paginated rows and supports an export of the current filtered result. The scatterplot renders at most 1,500 matching measured rows; the table/export still retain every match. CSV input is capped at 10 MB and 15,000 video rows. CSV export protects common spreadsheet formula prefixes.

## Worked conversion example

Suppose a synthetic report has 1,000 views and 5 net subscribers for video A, 9,000 views and 9 net subscribers for video B, and 2,000 views with a blank subscriber field for video C. The covered sample is 10,000 views and 14 subscribers, so its pooled rate is 1.4 subscribers per 1,000 covered views. Averaging the two individual rates (5 and 1) would instead produce 3, which is not the metric used by Shorts Lab. Video C contributes to overall reach but not the covered conversion denominator. A recorded zero is different from a blank: it is a known subscriber value and its views belong in the denominator.

## Engineering

- `src/csv.js`: parsing, validation, schema matching, and deduplication.
- `src/analytics.js`: weighted metrics, segmentation, spreadsheet-safe quoting.
- `src/app.js`: accessible dashboard, chart, input and export flows.
- `test/`: Node-native unit tests; no package install.
- `scripts/smoke.cjs`: optional Playwright + Python browser check (install Playwright in your development environment and use Playwright Chromium or set `CHROMIUM_PATH`).

Independent creator tool; not affiliated with YouTube.
