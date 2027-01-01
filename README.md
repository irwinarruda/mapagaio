<p align="center">
  <img src="public/brand/logo-dark.svg#gh-dark-mode-only" alt="Mapagaio" width="320">
  <img src="public/brand/logo-light.svg#gh-light-mode-only" alt="Mapagaio" width="320">
</p>

<h3 align="center">Watch a street somewhere in the world. Drop your pin on the map.<br>The closer you land, the more you score.</h3>

<p align="center">
  <a href="https://github.com/irwinarruda/mapagaio/actions/workflows/ci.yaml"><img src="https://img.shields.io/github/actions/workflow/status/irwinarruda/mapagaio/ci.yaml?branch=main&labelColor=111418" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-57BF5A?labelColor=111418" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/English%20%C2%B7%20Portugu%C3%AAs-E8EAE4?labelColor=111418" alt="In English and Portuguese">
</p>

<h3 align="center"><a href="https://mapagaio.com/en">Play at mapagaio.com</a></h3>

<p align="center">
  <a href="#how-a-round-goes">How a round goes</a> ·
  <a href="#what-you-get">What you get</a> ·
  <a href="#run-it">Run it</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#contributing">Contributing</a> ·
  <a href="#license">License</a>
</p>

<p align="center">
  <img src="docs/assets/round.webp" alt="A round of Mapagaio: a drone video of a city by the sea, with the clock, the video controls and a small map to guess on" width="900">
  <br>
  <sub>Video: <a href="https://www.youtube.com/watch?v=Z_6vS1AXyKk">“Salvador como você nunca viu”</a>, by Above The Grid</sub>
</p>

Mapagaio is a free multiplayer geography game. It plays a real video of a real place, on foot, by car or from a drone, and you work out where it was filmed. Play alone or in a room with up to 50 people. There is no account, and it shows no ads of its own.

The name joins _mapa_, map, and _papagaio_, parrot, in Portuguese.

## How a round goes

**1. Watch.** The video plays and the clock runs. Look for the language on a sign, the side of the road, the plants, the light.

**2. Guess.** Open the map, drop your pin and confirm. You can move it until you do.

<p align="center">
  <img src="docs/assets/map.webp" alt="The open map of the world with a pin on it and a button to confirm the guess" width="760">
</p>

**3. See who was closest.** The map shows the real place, everyone's pin and how far each one landed. A perfect guess is worth 5,000 points.

<p align="center">
  <img src="docs/assets/reveal-dark.webp#gh-dark-mode-only" alt="The reveal: the real place, four pins joined to it by dotted lines, and the points of each player" width="760">
  <img src="docs/assets/reveal-light.webp#gh-light-mode-only" alt="The reveal: the real place, four pins joined to it by dotted lines, and the points of each player" width="760">
</p>

## What you get

### A room for your friends, in one link

Create a room and send the link, or read out its five letters. Friends type a name, pick an emoji and are in. A room can be private or public, have a password and a player limit, and has a chat before, during and after the match.

<p align="center">
  <img src="docs/assets/lobby-dark.webp#gh-dark-mode-only" alt="The lobby: the room code, four players, the options of the match and the chat" width="900">
  <img src="docs/assets/lobby-light.webp#gh-light-mode-only" alt="The lobby: the room code, four players, the options of the match and the chat" width="900">
</p>

### The match you want

Play the whole world, one continent or one country. Choose walks, drives or drone flights, by day or by night, from 1 to 20 rounds, with 15 seconds to 5 minutes for each or no clock at all. Turn on the speed bonus for a rush, or take the video controls away for a hardcore match.

### A podium at the end

The best three stand on it as their own pins, and every place of the match is on the map beside them. The result can be shared as text that keeps the places secret, so whoever reads it can still play them.

<p align="center">
  <img src="docs/assets/final-dark.webp#gh-dark-mode-only" alt="The final ranking: a podium with three players, the winner with a crown, and the places of the match on a map" width="900">
  <img src="docs/assets/final-light.webp#gh-light-mode-only" alt="The final ranking: a podium with three players, the winner with a crown, and the places of the match on a map" width="900">
</p>

### Made for a phone too

The same game, in a light and a dark theme. Losing the signal or closing the tab in the middle of a match does not lose your place: open the room again and your points are still there.

<p align="center">
  <img src="docs/assets/phone-lobby.webp" alt="The lobby on a phone" width="24%">
  <img src="docs/assets/phone-round.webp" alt="A round on a phone, with three friends who have already guessed" width="24%">
  <img src="docs/assets/phone-reveal.webp" alt="The reveal on a phone" width="24%">
  <img src="docs/assets/phone-final.webp" alt="The podium on a phone" width="24%">
</p>

### Places from everywhere

More than 800 videos in over 200 countries and territories, and every one had to [prove where it was filmed](docs/catalogue.md). A world match gives each continent the same chance, so it is not always Europe. [Yours can be next](#add-a-video).

## Run it

You need [Bun](https://bun.sh). There is nothing to configure: no database, no key, no environment file. Usage statistics stay off until a server sets [`POSTHOG_TOKEN`](docs/hosting.md#usage-statistics).

```sh
git clone https://github.com/irwinarruda/mapagaio.git
cd mapagaio
bun install
bun run dev                      # http://localhost:3000
```

For production:

```sh
bun run build && bun run start   # on PORT and HOST
```

The rooms live in the memory of one process, so it needs a server that stays up, and a restart ends the matches. [Hosting](docs/hosting.md) says what to ask of one.

To look around without a server, open the demo rooms. Friends arrive, talk, guess and drop out by themselves:

```sh
bun run dev:mock                 # http://localhost:3300
```

<p align="center">
  <img src="docs/assets/home-dark.webp#gh-dark-mode-only" alt="The first page: a name, buttons to create a room or play solo, open rooms to enter, and a map of South America with pins" width="900">
  <img src="docs/assets/home-light.webp#gh-light-mode-only" alt="The first page: a name, buttons to create a room or play solo, open rooms to enter, and a map of South America with pins" width="900">
</p>

## How it works

The server owns the room: who is in it, the clock, the videos, the guesses and the points. A browser sends commands over HTTP and listens to one stream of server-sent events. Whenever something changes, each player gets the whole room again, as that player may see it. The place is never in it before the reveal.

| Part   | Made with                                                                                    |
| ------ | -------------------------------------------------------------------------------------------- |
| App    | [TanStack Start](https://tanstack.com/start), React, Tailwind CSS and Zustand, in TypeScript |
| Server | [Bun](https://bun.sh), with the rooms in memory                                              |
| Map    | [MapLibre GL JS](https://maplibre.org), with tiles by [OpenFreeMap](https://openfreemap.org) |
| Videos | YouTube's own embedded player                                                                |

- [Architecture](docs/architecture.md): how a round works and why it is built this way
- [Hosting](docs/hosting.md): what a host has to offer
- [The virtual machine](infra/vm/README.md): how the one that runs the game is set up
- [The catalogue](docs/catalogue.md) and [every video in it](docs/catalogue-report.md)
- [YouTube](docs/youtube.md): playback, and how it could give the answer away
- [Other geography games](docs/reference-games.md)

## Contributing

Issues and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) has the details.

### Add a video

Anyone can, with nothing to install: [fill in the form](https://github.com/irwinarruda/mapagaio/issues/new?template=add-video.yml) with a link, a place and a few tags. A comment answers with what was found, and when a maintainer agrees the entry becomes a pull request by itself.

### Change the code

```sh
bun run dev:mock    # the whole game, with no backend
bun run verify      # everything CI checks
```

<details>
<summary><b>The link of every demo screen</b></summary>

<br>

In `dev:mock` the rooms live in the browser, and one lasts until the page reloads. The videos are real ones from the catalogue, played by YouTube, and the map comes from the internet too.

| Link                               | What it shows                                                                     |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| `/r/LOBBY`, `/r/GUEST`, `/r/CROWD` | The lobby as host, as guest, and with 50 players                                  |
| `/r/QUIET`                         | A lobby with the chat off                                                         |
| `/r/JOINS`, `/r/TAKEN`             | An invitation, and one to a room that is full                                     |
| `/r/PARTY`, `/r/LOCKS`             | The public rooms on the first page: an open one, and one with the password `mapa` |
| `/r/BACKS`                         | Coming back from another browser to a match under way                             |
| `/r/OPENS`                         | A video that is still loading                                                     |
| `/r/ROUND`, `/r/ALONE`             | A round with friends, and one alone                                               |
| `/r/TOUGH`                         | A hardcore round, with no control over the video                                  |
| `/r/WAITS`                         | A guess confirmed, waiting for the others                                         |
| `/r/PLACE`, `/r/QUICK`             | The reveal, and one with the speed bonus                                          |
| `/r/FINAL`, `/r/ARENA`, `/r/TWINS` | The podium, with 50 players, and with a tie                                       |
| `/r/SCORE`                         | The result of a solo match                                                        |
| `/r/BLOCK`, `/r/FAILS`             | A video the browser holds back, and one that fails                                |
| `/r/DROPS`                         | A connection that dropped                                                         |
| `/r/ZZZZZ`                         | A room that is gone                                                               |

`dev:mock` is for a person trying the game. `bun run dev:mock:test`, on port 3310, is for automated tests: YouTube refuses to play in a browser that automation launched, so a gray frame that counts seconds takes its place. It says which video would play and at what speed.

</details>

### Check it

| Command                   | What it does                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------- |
| `bun run check:fix`       | Format, lint and architecture rules                                                     |
| `bun run typecheck`       | Types                                                                                   |
| `bun run test`            | Rules, the server, and the app's store playing against the server                       |
| `bun run test:ui`         | Every screen and what it does, on the demo rooms, without a browser                     |
| `bun run gates`           | Builds, then checks sizes and what may be in the bundle                                 |
| `bun run test:e2e`        | What needs a browser: the map, the layout, a solo match, and friends on the real server |
| `bun run screens`         | Saves a picture of every screen to `docs/screenshots/mock`                              |
| `bun run test:match`      | A whole match with four clients, against the build that `gates` leaves                  |
| `bun run screenshots`     | A whole match in two real browsers, saved to `docs/screenshots`                         |
| `bun run verify`          | All of the checks that CI runs, one after the other                                     |
| `bun run catalogue:check` | Asks YouTube whether every video is still up and open to other sites                    |

## License

The source code of Mapagaio is under the [MIT license](LICENSE). That license covers the source code only. It does not cover:

- the videos, which YouTube's own player shows and which belong to whoever published them
- what YouTube says about them, such as titles and channel names
- the video frames in the pictures above, which belong to whoever filmed them
- the map data, © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the Open Database License
- the fonts, under the SIL Open Font License
- the names and marks of anyone else

The map is drawn from tiles by [OpenFreeMap](https://openfreemap.org), in the schema of [OpenMapTiles](https://openmaptiles.org/), with data from OpenStreetMap. [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) credits every work the game carries, with its license.

**Mapagaio is an independent project.** It is not affiliated with, endorsed by or sponsored by YouTube, Google, OpenStreetMap or any other company, product or brand named here.
