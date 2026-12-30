# Contributing

## Add a video

A video belongs in the game when it films one real place for a few minutes and its own words say where that is. Walks, drives and drone flights all work, by day or by night.

**On GitHub, with nothing to install:** choose New issue, then "Add a video". The form asks for what only a person can tell:

| Question             | What to answer                                                                                                       |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- |
| YouTube link         | A video that is public and that its owner lets other sites play                                                      |
| OpenStreetMap link   | The square, street or neighborhood where it was filmed, opened on [openstreetmap.org](https://www.openstreetmap.org) |
| City                 | Its usual name in English, and in Portuguese if you know it                                                          |
| Continent            | South America, North America, Europe, Asia, Africa or Oceania                                                        |
| Kind of video        | Walking, Driving or Drone                                                                                            |
| Time of day          | Day or Night                                                                                                         |
| Reach                | How far the video goes from that point: 1, 2, 5 or 10 km. A pin inside it is a perfect guess                         |
| Starts at, Ends at   | The part filmed there, without the intro and the end cards                                                           |
| What names the place | The words of the title or the description that say where it is. Only the reviewer reads them; the game keeps none    |

The title, the channel, the coordinates and the country are looked up. A comment then shows the entry, or says what has to change; edit the issue and it is checked again. When a maintainer agrees, the entry becomes a pull request by itself.

**With the repository on your computer,** the same questions are options of one command, and `--check` only shows what it would write:

```sh
bun run catalogue:add --help
```

What each entry has to prove, and why, is in [docs/catalogue.md](docs/catalogue.md). Never guess a place: a wrong pin costs every player the round.

## Change the code

`bun run dev:mock` opens every screen with no backend. [docs/architecture.md](docs/architecture.md) says where things go and which kind of test a change needs, and [README.md](README.md#check-it) lists the checks.

A new library, font or other work that the game carries goes in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), with its license and its copyright line.

## The license of what you send

Mapagaio is under the [MIT license](LICENSE), and contributions are submitted under that same license. By sending one, you confirm that it is yours to give. The videos themselves are never part of a contribution: an entry only links to one, and it still belongs to its owner.
