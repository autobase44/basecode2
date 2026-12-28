# Team tasks

A small shared task list. `npm start` serves it on port 3000, `npm test` runs the tests.

## The digest

`/digest` is the plain-text morning digest. It only looks at the first 50 tasks that were added; anything added after that is left out, however urgent it is. Of those it lists the tasks that are still open and have priority Urgent (5) or High (4) — done tasks and Normal, Low and Someday tasks never appear.

The lines come highest priority first, Urgent before High, and within the same priority in the order the tasks were added. Each line is the title, followed by the owner in brackets when the task has one. When nothing qualifies it says `Nothing urgent today.`
