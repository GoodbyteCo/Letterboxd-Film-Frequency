# [Film Frequency](https://filmfrequency.com)
**A contribution graph for Letterboxd**

Film Frequency generates Github-like contribution graphs based on the number of films you've logged each day. 
Enter a username, @handle, or Letterboxd profile or diary link. The graph opens
on the newest available year. Only dated watches in public diaries can be
fetched by username.

On phones, the year fits into a grid of 12 months. Tap a month to see the
individual days, or tap a square to go straight to that date. The year picker
stays beside the title. Use the search icon to look up another profile after
importing your own diary.

![Screenshot of the Film Frequency website](screenshot.png)

### Explore the graph with a keyboard

Use the results heading to find the annual total. Tab to a month and press
Enter. The dialog selects the first watched date, or the first day if there
are no recorded watches. Use the arrow keys to change dates. In Orca, use
Insert+A to switch to focus mode if the arrows are reading the page.
For public profiles, Tab takes you to the selected date’s Letterboxd link.
Escape returns to the month. “No data” means the diary is incomplete for
that date. “0 films” means there are no watches in the loaded diary that day.

See the [screen reader test report](docs/accessibility.md) for findings,
test data and instructions for repeating the checks.

### Import your full diary

1. Choose [Export from Letterboxd](https://letterboxd.com/data/export/) and sign in to Letterboxd if prompted. If the download doesn't start, use [Data settings](https://letterboxd.com/settings/data/).
2. Drop the downloaded ZIP anywhere on Film Frequency or select **Choose a file** and find it in Downloads. The graph opens automatically. No username or unzipping is required.

Film Frequency reads only `diary.csv` from the export and counts each **Watched Date**,
including rewatches. You can also choose `diary.csv` directly. The file stays in
your browser. By default, clearing the diary or reloading the page removes the imported graph.

Before replacing a graph, the browser checks the ZIP structure and the diary’s
CRC-32 checksum, then validates the UTF-8 CSV and every watch date. Only daily
counts are kept from the CSV. If a check fails, your current graph stays in place.
Download a fresh export if the file is damaged. Checksums detect corruption
but cannot verify who created the file.

ZIPs can contain up to 10,000 entries and must be 100 MiB or smaller. The diary
itself can be up to 16 MiB, with at most 250,000 watches, 32 columns and a
64 KiB record size limit. For larger archives, choose the original diary.csv directly.

### Optional automatic updates

After importing a fresh export, confirm your username and choose **Save & auto-update**.
The app suggests a username from a standard export filename or the last lookup.
One diary is stored in IndexedDB on this browser for this site. The saved record
contains the username, daily counts, recent feed IDs and dates, and the last check
time. **Forget saved diary** removes it. The ZIP and CSV are never uploaded or saved.

Opening the home page restores the graph and checks the public Letterboxd RSS feed.
The app also checks when you return to a tab after five minutes since the last check,
or when you choose **Check now**. A shared profile URL still opens the requested
public profile. You can switch back with **Open saved diary**.

The first check verifies that every recent feed date fits the imported counts.
Later checks match viewing IDs in publication order, so a newly logged rewatch
can count on an older date. The feed only covers recent activity. If it stops
overlapping, reimport a fresh ZIP and replace the saved diary. Changes outside
the feed, including older edits and deletions, require a fresh export as well.
A failed check leaves the last saved graph in place.

### Operational notes

The Vue app and Vercel diary handler share a Node.js development server.
Use Node.js 24 and run `npm ci`, then `npm run dev`.
The handler at `/api?user=USERNAME` needs HTTPS access to letterboxd.com.
The update endpoint `/api?user=USERNAME&feed=1` reads only the public RSS feed
and returns recent entry IDs and watch dates. No scheduled job or cloud database
is needed.

Run `npm run lint` to check JavaScript, TypeScript and Vue scripts. Use braces
around every conditional branch and loop body, even for a single statement.
GitHub Actions runs this check on pull requests and pushes to `main`.

Run `npm test` for offline diary tests and `npm run build` for the production frontend.

The scraper starts at the public Diary tab and follows its Older links. If
Letterboxd returns HTTP 403 on a later page, the graph retains the watches
already read. Selecting an unloaded year requests its public Diary Year page
at `/api?user=USERNAME&year=YYYY`. If the first page is unavailable with HTTP
403, the app uses the public RSS feed instead. Both partial results are labeled.
An empty square in a partial graph does not mean no films were watched.

On Vercel, Runtime Cache reuses public results in the same region for 15 minutes
for complete diaries and 5 minutes for partial diaries. A denied year has a
1-minute cooldown. The CDN can cache successful responses for another minute.
Caching reduces repeated requests but cannot fill missing dates.
