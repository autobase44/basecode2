A CSV export would read the records the page already lists and write them as comma-separated rows, with a header row of the field names.
The server would build the file from that data and send it with a Content-Disposition attachment header so the browser downloads it as a .csv file.
Values would be quoted and escaped where they contain commas, quotes or newlines, so the file opens cleanly in a spreadsheet.
