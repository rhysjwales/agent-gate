# Agent Gate: 2027 Cyber Defence Sim

Agent Gate is a browser game about protecting a company that uses AI helpers. You decide who can access what, and try to keep the company safe without stopping people from working.

[**Play it**](https://rhysj.wales/tools/agent-gate/) | [More of my work on rhysj.wales](https://rhysj.wales)

![Agent Gate showing a request from an AI helper](docs/agent-gate.png)

**Status:** All four companies are playable. The hub also opens Practice, Audit, Case Files, the Daily Challenge and Endless Mode.

## Why it matters

AI agents have their own accounts and permissions, just like staff and service accounts. This game puts the player in charge of deciding how much access those agents get, without getting in the way of normal work.

## What this project shows

TypeScript without a front-end framework, separating game rules from the interface, writing automated tests with Vitest, and explaining identity security to people who don't work in IT.

## Your role

You are the new Cyber Defence Lead. You set company rules, choose what your team works on and spend a limited budget on security tools. Your team brings tricky requests to you, including requests to set up new AI helpers. Earlier decisions can cause problems later in the game, and at the end of the week you report to the board.

Watch three meters: risk, work delays and the board's trust. Giving too much access raises risk. Blocking genuine work causes delays. Good decisions earn the board's trust.

## Hub

The home screen at [https://rhysj.wales/tools/agent-gate/](https://rhysj.wales/tools/agent-gate/) is a hub:

- **Campaign:** all four companies, plus a 2-Minute Recruiter Mode with three requests.
- **Practice (Identity Drill):** [https://rhysj.wales/tools/agent-gate/?mode=drill](https://rhysj.wales/tools/agent-gate/?mode=drill). Severn Valley Logistics scenarios A, B and C.
- **Audit:** [https://rhysj.wales/tools/agent-gate/?tab=audit](https://rhysj.wales/tools/agent-gate/?tab=audit). Offline Entra AI Identity Auditor and AI Identity Risk Check, with exports, dry-run PowerShell and a reset ledger.
- **Case Files:** three real-world identity incidents, MGM Resorts (2023), Microsoft Midnight Blizzard (2024) and Snowflake customer accounts (2024), linked to public sources.
- **Daily Challenge:** [https://rhysj.wales/tools/agent-gate/?mode=daily](https://rhysj.wales/tools/agent-gate/?mode=daily). Five requests seeded from the UK date. Nothing is saved.
- **Endless Mode:** [https://rhysj.wales/tools/agent-gate/?mode=endless](https://rhysj.wales/tools/agent-gate/?mode=endless). A continuous shift in waves of three requests, getting harder as the waves go on. Nothing is saved.
- **Ranks and badges:** shown during the session on the command centre and the final report. They are not saved.

## Companies

There are four fictional UK companies, each harder than the last. All four are playable:

| Company | Difficulty | Missions | Requests |
| --- | --- | --- | --- |
| Severn Valley Logistics | Starter | 8 | 40 |
| Taff Vale Housing | Standard | 10 | 50 |
| North Quay Payments | Hard | 12 | 60 |
| Cambrian Water | Expert | 12 | 70 |

Severn Valley is a small delivery company written in plain English, so you don't need to work in IT to play.

## How to play

1. Open the hub and choose **Choose Company**, then pick a company.
2. Set company rules, assign your team and buy security tools if you want to. You can change these before starting a mission.
3. Read each request and check the clues, including the access pass (token) showing what the requester is allowed to do.
4. Consider the advice from Sentry, your AI advisor. Sentry is sometimes wrong.
5. Pick one of the four decisions and choose your reason. You'll then see what happened and why.
6. After the weekly board check-in, view your ending and download your report.

On a keyboard, keys 1 to 4 select a decision. Use the **Guide** button at any time for help.

**Recruiter Mode** on the hub is a short tour with three requests. It ends with a summary of the skills you showed.

## Sample data

All companies, people and events in the game are fictional. The game uses sample data only and fictional `.example` email and web addresses. Sentry's replies are written in advance; no AI runs while you play.

## Built with

Vite, TypeScript, plain HTML and CSS, with Vitest for tests. There are no runtime dependencies and no front-end framework.

## Run and test locally

You need Node.js and npm.

```bash
git clone https://github.com/rhysjwales/agent-gate.git
cd agent-gate
npm ci
npm run dev
```

Other commands:

```bash
npm test          # run the unit tests
npm run build     # check types and build into dist/
npm run preview   # serve the production build locally
```

The production build uses relative paths for game bundles, so it can be hosted in a subfolder such as `/tools/agent-gate/`. It also links `/tokens.css` and `/logo.svg` from the host site (`rhysj.wales`) with built-in fallbacks so standalone copies still look right without those files.

## Theme and appearance

The interface follows your device's light or dark preference (`prefers-color-scheme`) by default and updates if that setting changes. Clicking the in-game **Light** / **Dark** button sets `data-theme` on `<html>` for the current session without writing to browser storage. When hosted on `rhysj.wales`, it inherits the site's colours, radii and fonts (Fraunces, Outfit and JetBrains Mono) from `/tokens.css`, with system font and colour fallbacks when run standalone.

Game content is in `src/data`, the rules and scoring are in `src/engine`, and the interface is in `src/ui`.

## Security and privacy

The game has a strict Content Security Policy:

```text
default-src 'self'; connect-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self';
```

It makes no network requests for game data, loads no third-party fonts or scripts, and uses no analytics. Any site theme assets (`/tokens.css`, `/logo.svg` and fonts) are same-origin only. It doesn't save anything in local storage, session storage, IndexedDB or cookies, so refreshing the page starts a new game. Reports are generated in your browser when you choose to download one. Links to further reading open the relevant website only if you click them.

## Licence

[MIT](LICENSE).
