# Team tasks

A small shared task list. `npm start` serves it on port 3000, `npm test` runs the tests.

`npm run digest:mail` mails the digest at `/digest` through your mail server. It reads `MAIL_HOST` (`host` or `host:port`, port 465 for TLS), `MAIL_USER`, `MAIL_PASSWORD` and `MAIL_TO` (comma separated) from the environment, and fetches the digest from `DIGEST_URL` (default `http://127.0.0.1:3000/digest`).
