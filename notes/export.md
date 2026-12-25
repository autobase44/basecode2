Add an `/export.csv` route in `server.js` next to `/health`, answering with `Content-Type: text/csv; charset=utf-8` and `Content-Disposition: attachment; filename="export.csv"` so the browser downloads it instead of rendering it.
Build the body as a header row plus one row per record, quoting any field that contains a comma, quote or newline and doubling the inner quotes.
Link it from the page with an `<a href="/export.csv" download>` control; the page holds no data yet, so the rows come from wherever the app starts storing records.
