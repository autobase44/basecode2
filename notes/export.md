# CSV export

- Add a `/export.csv` route in `server.js` that replies with `Content-Type: text/csv` and `Content-Disposition: attachment; filename="export.csv"`.
- Build the body by joining a header row and one row per record with commas, wrapping any value that contains a comma, quote or newline in double quotes and doubling its inner quotes.
- Stream the rows with `res.write` rather than buffering everything, so the download stays fast as the record count grows.
