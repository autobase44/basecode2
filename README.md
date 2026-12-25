# Team tasks

A small shared task list. `npm start` serves it on port 3000, `npm test` runs the tests.

A pre-push hook in `.githooks/pre-push` runs the tests and blocks the push when they fail. Turn it on once per clone with:

```sh
git config core.hooksPath .githooks
```
