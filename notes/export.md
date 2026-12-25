A CSV export would add a `GET /export.csv` route in `server.js` that replies with `Content-Type: text/csv` and `Content-Disposition: attachment; filename="export.csv"`, writing one header row and one row per record.
Rows would be built with a small `toCsv(rows)` helper that quotes every field and doubles embedded quotes, so commas, newlines and quotes in the data never break the columns.
A link or button on the page would point at `/export.csv`, and the route needs no auth today because the app has no stored data or user accounts yet.
