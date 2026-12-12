# [Film Frequency](https://filmfrequency.com)
**A contribution graph for Letterboxd**

Film Frequency generates Github-like contribution graphs based on the number of films you've logged each day. 
Enter a username, @handle, or Letterboxd profile or diary link. The graph opens
on the newest available year. Only dated watches in public diaries can be
fetched by username.

![Screenshot of the Film Frequency website](screenshot.png)

### Import your full diary

1. Choose [Export from Letterboxd](https://letterboxd.com/data/export/) and sign in to Letterboxd if prompted. If the download doesn't start, use [Data settings](https://letterboxd.com/settings/data/).
2. Drop the downloaded ZIP anywhere on Film Frequency or choose it from your device. The graph opens automatically. No username or unzipping is required.

Film Frequency reads only `diary.csv` from the export and counts each **Watched Date**,
including rewatches. You can also choose `diary.csv` directly. The file stays in
your browser. Clearing the diary or reloading the page removes the imported graph.

### Operational notes

The Vue app and Vercel diary handler share a Node.js development server.
Use Node.js 24 and run `npm ci`, then `npm run dev`.
The handler at `/api?user=USERNAME` needs HTTPS access to letterboxd.com.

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
