# [Film Frequency](https://filmfrequency.com)
**A contribution graph for Letterboxd**

Film Frequency generates Github-like contribution graphs based on the number of films you've logged each day. 
Just enter your Letterboxd username and select the year. Note that your Letterboxd profile must be public for
the site to work, and that only _logged_ movies are counted towards the graph.

![Screenshot of the Film Frequency website](screenshot.png)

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

For complete history, download your [Letterboxd export](https://letterboxd.com/settings/data/),
unzip it and select **Import diary.csv**. Film Frequency counts the **Watched Date**
column locally in the browser. The file is never sent to the server.
