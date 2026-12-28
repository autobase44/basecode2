# Team tasks

A small shared task list. `npm start` serves it on port 3000, `npm test` runs the tests.

## What the digest includes

`/digest` is the plain-text morning digest. It lists every task that is **not done** and has priority **Urgent** (5) or **High** (4). Normal, Low and Someday tasks never appear, and neither do finished tasks.

The order is Urgent tasks first, then High, and within the same priority the task added first comes first. If no task qualifies, the digest is the single line `Nothing urgent today.`

Only the 50 tasks added first are looked at, so anything added after those never reaches the digest.
