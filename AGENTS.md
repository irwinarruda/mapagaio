# Mapagaio

A geography game: watch a video of somewhere, drop a pin on the map, and the closest pin wins. It is one TanStack Start app, built the way [The Chatbot](https://github.com/irwinarruda) is: a feature is one folder, `src/modules/<feature>`, where `domain` and `contracts` are pure and shared by both sides, `server` is its backend and `client` its web app. `src/server` and `src/client` are the two hosts that wire the features together, and `src/routes.ts` maps every URL.

- `videos` is the catalogue and how a round draws from it.
- `rooms` is everything else: rooms, players, chat, matches and every screen.

Structure and style are enforced, not described: `biome.json` and `infra/biome` say what each folder may hold and import, and the message of a failed check says where the code goes instead. Production code has no comments; the reason goes in a name, a test or [docs/architecture.md](docs/architecture.md).

`bun run dev:mock` opens the web app on demo rooms, with no backend and with real YouTube videos. `bun run dev:mock:test` is the same with a stand-in for YouTube, for automated tests. `src/client/mock/scenes.ts` lists the link of every screen.

The store is the source of truth: a screen reads `useApp` and calls it, and keeps no state. [docs/architecture.md](docs/architecture.md) says which kind of test a change needs; most belong in `tests/integration` or `tests/client/screens`.

## Before you say it works

`bun run check:fix`, then `bun run verify` passes: it runs Biome, the types, every test, the bundle gates and a whole match, as CI does. `test:e2e` starts its own servers, on 3310 and 3311. `test:match` plays a match with four clients against the build that `gates` leaves.

A new screen or state gets a demo room and a scene, and `test:ui` then opens it.

A change to a screen also needs eyes on it: `bun run screens` leaves every screen, on a desktop and on a phone, in `docs/screenshots/mock`. A change to the video or the map needs the real thing: `PINO_URL=<url> bun run screenshots` plays a match with two real browsers and YouTube.

## What no check can tell you

- The answer never reaches a browser before the reveal. A new field in `RoomDTO` that says anything about the video goes in `RevealDTO`. [docs/youtube.md](docs/youtube.md) has what leaks anyway.
- Never invent a video or a place. `bun run catalogue:add` writes an entry, and [docs/catalogue.md](docs/catalogue.md) says what each one has to prove.
- YouTube refuses to play in a browser that automation launched. The screenshot script opens an ordinary Chrome and connects to it.
- Rooms live in memory, so a deploy ends every match. [docs/hosting.md](docs/hosting.md) has what that asks of a host.
- Colors come from [Folha](https://github.com/irwinarruda/folha-theme) and marks from irwin-ui, copied here exactly as those projects deliver them: `folha.css`, `folha-tailwind.css` as `theme.css`, and only the marks that `Logo.tsx` names, the one file that knows them (`favicon.ico` goes to `public/`). To change one, change it there and copy it again; never edit it here.
- Every text is in `en.json` and `pt-BR.json`, with every accent. The guide of the first page has its own pair, `home-guide.*.json`, so no page waits for it.
- Commits follow Conventional Commits, without a co-author trailer.
