# Mapagaio

A free multiplayer geography game. A video of somewhere in the world plays; open the map, drop your pin, and the closer you land the more you score. Alone or with up to 50 players in a room, with no account, in Portuguese and English.

## Run it

```sh
bun install
bun run dev                  # http://localhost:3000
```

```sh
bun run build && bun run start   # production, on PORT and HOST
```

```sh
bun run dev:mock             # the whole web app with no backend, on http://localhost:3300
bun run dev:mock:test        # the same without YouTube, on http://localhost:3310
```

There is nothing to configure: no database, no key, no environment file.

### Screens without a server

In `dev:mock` the rooms live in the browser, with friends who arrive, talk, guess and drop out. Each screen has a link of its own:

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

A room lasts until the page reloads. The videos are real ones from the catalogue, played by YouTube, and the map comes from the internet too.

`dev:mock` is for a person trying the game. `dev:mock:test` is for automated tests: YouTube refuses to play in a browser that automation launched, so a gray frame that counts seconds takes its place. It says which video would play and at what speed.

## Check it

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

## Add a video

Anyone can: [open the form](.github/ISSUE_TEMPLATE/add-video.yml) under "New issue" on GitHub. It asks for a link, a place and a few tags, and a comment answers with what was found. [CONTRIBUTING.md](CONTRIBUTING.md) says what makes a good one.

## Read more

- [Architecture](docs/architecture.md): how a round works and why it is built this way
- [Hosting](docs/hosting.md): what a host has to offer
- [The virtual machine](infra/vm/README.md): how the one that runs the game is set up
- [The catalogue](docs/catalogue.md) and [every video in it](docs/catalogue-report.md)
- [YouTube](docs/youtube.md): playback, and how it could give the answer away
- [Other geography games](docs/reference-games.md)

## License

The source code of Mapagaio is under the [MIT license](LICENSE). That license covers the source code only. It does not cover:

- the videos, which YouTube's own player shows and which belong to whoever published them
- what YouTube says about them, such as titles and channel names
- the map data, © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the Open Database License
- the fonts, under the SIL Open Font License
- the names and marks of anyone else

The map is drawn from tiles by [OpenFreeMap](https://openfreemap.org), in the schema of [OpenMapTiles](https://openmaptiles.org/), with data from OpenStreetMap. [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) credits every work the game carries, with its license.

**Mapagaio is an independent project.** It is not affiliated with, endorsed by or sponsored by YouTube, Google, OpenStreetMap or any other company, product or brand named here.
