# Contributing

Thanks for helping. Bug reports and small, focused pull requests are welcome.

## Run it

```sh
npm install
npm run dev
```

## Before you open a pull request

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

- Keep scheduling logic (time maths, totals, checks, PDF and Word layout) in `src/lib/` with tests in `test/`; UI goes in `src/components/`.
- The tool must keep working offline in the browser: no servers, network calls, analytics or cookies.
- Run `npm run format` to apply Prettier.

## Pull requests

Fork the repo, make a branch, and open a pull request against `main` describing what changed and why. For larger changes, open an issue first.
