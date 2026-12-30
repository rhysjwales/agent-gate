# Agent Gate: 2027 Cyber Defence Sim

Agent Gate is a browser game about protecting a company that uses AI helpers. You decide who can access what, and try to keep the company safe without stopping people from working.

[**Play it**](https://rhysj.wales/tools/agent-gate/) | [Read the case study](https://rhysj.wales/tools/agent-gate/case-study/) | [More of my work on rhysj.wales](https://rhysj.wales)

![Agent Gate showing a request from an AI helper](docs/agent-gate.png)

**Status:** Stage 1: Severn Valley playable, more companies coming.

## Why it matters

AI agents have their own accounts and permissions, just like staff and service accounts. This game puts the player in charge of deciding how much access those agents get, without getting in the way of normal work.

## What this project shows

TypeScript without a front-end framework, separating game rules from the interface, writing automated tests with Vitest, and explaining identity security to people who don't work in IT.

## Your role

You are the new Cyber Defence Lead. You set company rules, choose what your team works on and spend a limited budget on security tools. Your team brings tricky requests to you, including requests to set up new AI helpers. Earlier decisions can cause problems later in the game, and at the end of the week you report to the board.

Watch three meters: risk, work delays and the board's trust. Giving too much access raises risk. Blocking genuine work causes delays. Good decisions earn the board's trust.

## Companies

There are four fictional UK companies, each harder than the last:

| Company | Difficulty | Status |
| --- | --- | --- |
| Severn Valley Logistics | Starter | Playable |
| Taff Vale Housing | Standard | Coming soon |
| North Quay Payments | Hard | Coming soon |
| Cambrian Water | Expert | Coming soon |

Severn Valley is a small delivery company written in plain English, so you don't need to work in IT to play. Three missions with nine requests are available now. The other five missions in its plan are coming later.

## How to play

1. Choose **Choose Company**, then start at Severn Valley Logistics.
2. Set company rules, assign your IT support worker Sam Patel and buy security tools if you want to. You can change these before starting a mission.
3. Read each request and check the clues, including the access pass (token) showing what the requester is allowed to do.
4. Consider the advice from Sentry, your AI advisor. Sentry is sometimes wrong.
5. Pick one of the four decisions and choose your reason. You'll then see what happened and why.
6. After the weekly board check-in, view your ending and download your report.

On a keyboard, keys 1 to 4 select a decision. Use the **Guide** button at any time for help.

**Recruiter Mode** on the title screen is a short tour with three requests. It ends with a summary of the skills you showed.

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
