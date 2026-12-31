# The catalogue

`src/modules/videos/server/repositories/videos.json` has every video the game can draw. [catalogue-report.md](catalogue-report.md) has the counts and the full list, written by `bun run catalogue:report`.

South America has the most videos, four in ten of them in Brazil, and the draw gives every continent the same share whatever the counts are.

## What an entry has to prove

1. **It exists and can be embedded.** YouTube's public oEmbed answer and the embedded player's own status were both checked when the video was added. `bun run catalogue:check` asks oEmbed again for every video; run it now and then, because owners delete videos.
2. **The place comes from the video's own words.** The title names it, and for most the description does too. `evidence` keeps the title and the channel, to give credit. It never keeps the description, which is the channel's own text, and an entry that has one is refused.
3. **The coordinates come from OpenStreetMap,** by looking that place up, and `evidence.osm` says which object was used. Lookups that landed on the wrong place were found by hand and replaced by a landmark in the same area. Every point was then looked up backwards, to confirm it falls in the right country.
4. **The part that plays is in that place.** Frames from the start, middle and end of each video were looked at. Rounds start between 35% and 60% of the video, clear of intros, and never run past 85%, clear of end cards.

The 572 videos added in December 2026 also passed these checks:

- **The place has a second source.** Every point was compared with the city's position in GeoNames, because a street name often exists in the next town too.
- **It plays in a real browser.** Each one was started in the embedded player of an ordinary Chrome.
- **The part that plays does not say the answer.** Its frames were looked at, a program searched 48 of them for written words, and YouTube's captions, where a video has them, were read at two moments to find speech. Left out: the place's name written over the picture, a flag or a map, a narrator who talks about the place, a visit to another town, and a day that turns into night.

## How one is added

The answers come from the form on GitHub or from `bun run catalogue:add`, which are the same questions ([CONTRIBUTING.md](../CONTRIBUTING.md) lists them). The script looks up the rest: the title and the channel on YouTube, the point and the country on OpenStreetMap. The words that name the place are shown to whoever reviews, in the comment, and are not stored. It refuses a video that is there already, that other sites cannot play, or whose end is past its length, and a point far from others of the same city. It then writes the entry at the end of `videos.json` and the report again.

**The city is asked and not looked up,** because OpenStreetMap answers with what is right on a map and wrong in a game. For a hundred entries of this catalogue, 18 had a city there that no player would name: Chuo for Tokyo, Miraflores for Lima.

**The script says who it is.** It asks YouTube as `mapagaio-catalogue` and never pretends to be a site that embeds the video. YouTube's player answers only to such a site, so `catalogue:check` relies on oEmbed, which refuses a video that is gone or closed to other sites, and cannot see one that only the player would refuse, such as for its age limit. For one new video, the script also reads its page, for the length and whether it can be embedded. YouTube may take the script for a bot and tell it neither; both then go to the reviewer as something to check.

**A person still has to look.** No script can tell whether the picture is of that place. The comment on the issue links to the exact seconds a round can start and end at.

### Setting it up on GitHub

`.github/workflows/add-video.yaml` does the work, and needs this once:

1. Create the labels `video` and `approved`. The form can only set a label that exists.
2. In Settings, Actions, General, turn on "Allow GitHub Actions to create and approve pull requests".

To accept a video, set the label `approved`. The label is the permission: only people who may triage the repository can set it. GitHub holds the checks of a pull request that a workflow opened until someone presses "Approve workflows to run". If two are accepted at once, the second pull request conflicts with the first: take its label off and set it again, and it is written anew from `main`.

## What it does not prove

**The exact street at each second is not known.** A walk covers a neighborhood, so each entry has a `radiusKm`, the reach of the filmed area, and any pin inside it is a perfect guess. A distance shown as 800 m is therefore the distance to the middle of the area.

**Walking by day dominates,** because that is what people film. Drones at night are the rarest, with only four. The lobby shows how many videos each choice leaves.

**A country is offered on its own when it has five videos or more.**
