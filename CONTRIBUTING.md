# Contributing

Bug reports, problems and pull requests are welcome. For anything large, open an issue first so we can
agree on the approach.

## Making a change

1. Set the project up as in the [quick start](README.md#quick-start).
2. Branch from `main` and keep each commit to one logical change.
3. Before opening a pull request, run:

   ```bash
   npm run lint && npm run typecheck && npm test
   npm run test:integration   # if you touched the API; needs `npm run infra:up`
   npm run test:sandbox       # if you touched the judge; needs `npm run judge:images`
   npm run test:browser       # if you touched a screen; needs `npm run dev`, a seeded database and once `npx playwright install chromium`
   ```

CI runs all of these. The browser tests run there against the production stack, deployed on a fresh machine, after a
scripted duel. When one fails, the run keeps a trace: download `browser-traces` and open it with
`npx playwright show-trace <file>.zip` to see every step, screen and request.

## Adding a problem

Problems live in `packages/database/prisma/problems/library/`. Each has a statement, limits, an editorial,
a test generator, a main solution in TypeScript and a second, independent one in C++, usually with a slow
but obviously correct one as well.

```bash
npm run problems:verify -w @codeduel/database
```

This runs all of them on every test and on extra random inputs, and fails if any two disagree.

Write the problem yourself. Statements from AtCoder, LeetCode, Codeforces and similar sites are their
authors' work and cannot be copied here, even reworded; a well-known technique in a new setting is fine.

## Where things are

[ARCHITECTURE.md](ARCHITECTURE.md) explains how the parts fit together and why they are built that way.
[docs/status.md](docs/status.md) says where the project stands and what is still open.
