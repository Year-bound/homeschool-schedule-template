# Homeschool schedule template

Make a weekly homeschool schedule, by time or by subject, and print it as a PDF or download it as Word. Free, runs in your browser, nothing is uploaded.

**Use it online:** https://yearbound.org/homeschool-schedule-template

![The schedule template with a week typed in by time](docs/screenshot.png)

## Features

- Two layouts: **by time** (rows are time blocks, you type a subject into each day) or **by subject** (rows are subjects, you pick the days; it prints as a checklist to tick off).
- Monday to Friday, or add Saturday.
- One shared schedule, or a colour per child (up to 6 children). Rows for everyone stay grey.
- Weekly totals for each child, updated as you type.
- PDF download (US Letter, landscape), a Word (.docx) download you can edit later, and a blank printable PDF.
- Undo for removed rows and children. Keyboard usable and works on a phone.

## How it works

- **Blocks** print in start-time order; blocks without a start time go last in the order you typed them. A block runs from its start for its length (15 to 120 minutes) and prints as, for example, `8:30–9:00` (12-hour clock, no am/pm).
- **A new block** starts where the latest block ends (never later than 23:30).
- **Weekly totals** count only filled days within the chosen week (Saturday counts only when it's on). By time: each filled day cell adds the block's length. By subject: each ticked day adds the subject's minutes. With a colour per child, rows for "Everyone" count for every named child and a child's own rows count only for that child.
- **Checks before printing:** a block with text needs a start time; the week needs at least one subject; a named subject needs at least one day; a colour per child needs at least one named child.
- **The PDF** fits on one page when it can. A longer week runs onto more pages with the day header repeated, and the totals sit on the last page. It uses the PDF standard fonts, so characters outside them (emoji, most non-Latin scripts) print as "?" and the page tells you which ones. The Word file has the same rows and order.

## Run it locally

Needs Node 20 or later.

```sh
npm install
npm run dev      # starts the dev server and prints its address
npm test         # unit tests (Vitest)
npm run build    # static site in dist/
```

Also: `npm run lint`, `npm run typecheck`, `npm run format`.

## Privacy

Everything stays in your browser. Your schedule is saved in this browser's localStorage (key `homeschool-schedule.v1`) so it's there when you come back; "Clear schedule" removes it. The PDF and Word files are made on your device. There are no accounts, analytics, cookies or network requests.

## License

MIT, see [LICENSE](LICENSE). The Yearbound name and logo are not covered by the license.

## About

Made by Yearbound (https://yearbound.org), a homeschool planner and records app that's free to use for one child.

Other free tools:

- [homeschool-transcript-maker](https://github.com/Year-bound/homeschool-transcript-maker)
- [homeschool-gpa-calculator](https://github.com/Year-bound/homeschool-gpa-calculator)
- [homeschool-attendance-sheet](https://github.com/Year-bound/homeschool-attendance-sheet)
- [homeschool-letter-of-intent](https://github.com/Year-bound/homeschool-letter-of-intent)
- [homeschool-laws](https://github.com/Year-bound/homeschool-laws)
