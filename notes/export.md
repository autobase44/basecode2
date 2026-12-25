A CSV export would be a new route, `GET /export.csv`, that reads the app's records and replies with `Content-Type: text/csv` plus `Content-Disposition: attachment; filename="export.csv"` so the browser downloads a file.
The first row would be the field names as a header, then one row per record, with any value containing a comma, double quote or newline wrapped in double quotes and its inner quotes doubled.
A download link on the page would point at that route, and a test would assert the header row and one row of real data so the escaping stays correct.
