A CSV export starts as a `GET /export.csv` route in `server.js` that answers with `Content-Type: text/csv` and `Content-Disposition: attachment; filename="export.csv"`.
It writes a header row, then one row per record, quoting each value and doubling inner quotes so commas and newlines inside a value stay intact.
The page links it as a plain `<a href="/export.csv" download>` so the browser saves the file, behind the same auth the rest of the app uses.
