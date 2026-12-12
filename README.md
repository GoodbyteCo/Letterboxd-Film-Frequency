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

If Letterboxd declines a diary request with HTTP 403, the API uses the public RSS
feed and returns `partial: true`. The graph labels these as recent watches.
A missing feed entry does not mean that no films were watched on that date.

For complete history, download your [Letterboxd export](https://letterboxd.com/settings/data/),
unzip it and select **Import diary.csv**. Film Frequency counts the **Watched Date**
column locally in the browser. The file is never sent to the server.
