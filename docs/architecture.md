# Architecture

## One room, one snapshot

The server owns the room: who is in it, the clock, the videos, the guesses and the points. A browser sends commands over HTTP and listens to one stream. Every time anything changes, each player gets the whole room again, as that player may see it.

Sending everything each time is what keeps the client simple. There is no history to replay and no message to miss: a phone that slept for a minute reconnects, receives one snapshot and is right again. A snapshot is a few kilobytes, and a room changes a few times a second at most.

**The stream is server-sent events, not a WebSocket.** The traffic is lopsided: many updates down, a few small commands up. Server-sent events are plain HTTP, reconnect by themselves, and work with the framework's routes as they are. A WebSocket would need its own server, its own reconnection and its own message protocol, and would give nothing the game uses.

**Players have no account.** The browser holds a random secret in a cookie that scripts cannot read. What other players see as a player's id is a hash of that secret and the room's code, so an id cannot be used to play as someone else, or to follow someone between rooms. The cookie lasts 30 days, so closing the browser and opening it again finds the same seat.

## The rules have no clock and no network

`domain/room.ts` holds every rule. It never reads the time, sets a timer or takes chance from the system, and Biome refuses it if it tries: each change is told what time it is, and `deadline` says when the room next needs a `tick`. The service around it owns the one timer. That is why the tests play whole matches in milliseconds.

A room moves through these phases:

| Phase    | What ends it                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Lobby    | The host starts                                                                                                                |
| Loading  | Every online player has the video on screen, or 8 seconds pass                                                                 |
| Guessing | Everyone has confirmed, or time runs out. Someone who drops is waited for 8 seconds. Without a time limit, the host can end it |
| Reveal   | 25 seconds, or the host moves on. A solo player has no countdown                                                               |
| Finished | The host plays again, or goes back to the lobby                                                                                |

The clock starts after loading so nobody loses seconds to a slow connection.

## Three layers in the browser

| Layer                  | Where                                            | What it knows                                                          |
| ---------------------- | ------------------------------------------------ | ---------------------------------------------------------------------- |
| Repository and gateway | `client/app/repositories`, `client/app/gateways` | How to reach the server, the stream, YouTube and the browser's storage |
| Service                | `client/app/services`, `client/app/utils`        | What the screen shows and what each action does. No React, no network  |
| View                   | `client/screens`, `client/components`            | How it looks                                                           |

**The store is the one source of truth.** `useApp` holds everything a player can decide or lose: the room, the pin, whether the map or the chat is open, the name and the message being typed, the password for a door. A screen only reads it and calls its actions, so the whole game can be played, and tested, with no screen at all. A component keeps state only when nothing else could care about it: a menu that is open, how far the video was dragged on a phone, the second the clock shows, the size of a box, the map object of the library. A lint rule refuses `useState` in `screens/`.

A service asks for `IRoomRepository` and never learns which one it got; the container decides. `container/app.ts` gives the real ones, and `container/dev.ts` gives the `Test*` ones beside them, which is all that `bun run dev:mock` changes. The lint rules refuse an import, a `fetch` or a `localStorage` in the wrong layer.

The mock is more than canned answers because the server here is more than storage: it keeps the clock, draws the videos and gives the points. All of that is in `domain/room.ts`, which has no clock and no network, so `client/mock/DemoRoom.ts` runs the same rules in the browser. The videos are real too: a few entries of the catalogue in `client/mock/videos.json`, which a test compares with it.

**There are two mocks, and only YouTube is different.** `dev:mock` plays the real videos, for a person. `dev:mock:test` is for automated tests, because YouTube refuses to play in a browser that automation launched. There `client/mock/installTestYouTube.ts` takes the place of YouTube's own script, so the adapter that talks to it is still the real one. Each has its port, so a test never runs on the server of someone at work.

## Which test a change needs

Most tests are in the middle: several real pieces together, and a double only where the program ends. They run in seconds, and they survive a refactor, because they know what a player does and not how the code is cut.

| Layer                | Where                                | What is real                                                                     | What is not                                              |
| -------------------- | ------------------------------------ | -------------------------------------------------------------------------------- | -------------------------------------------------------- |
| A few unit tests     | `tests/domain`, `tests/client/rooms` | One rule or one service                                                          | Everything around it                                     |
| **Store and server** | `tests/integration`                  | The store, the adapters, the routes, the services, the rules, the catalogue      | The network between them, and time, which the test moves |
| **Screens**          | `tests/client/screens`               | Routes, screens, store and the rules of the room, on the demo rooms              | The backend, WebGL and YouTube's script                  |
| A few in a browser   | `tests/e2e`                          | A real Chrome. `stack.spec.ts` adds the real server, with two people in one room | YouTube's script                                         |

A new rule of the game goes in `tests/domain`. A new endpoint is asked by `rooms-api.test.ts` as soon as its body is listed there, which the types demand. What a player does goes in `tests/integration` when it takes the server to happen, and in `tests/client/screens` when it takes a screen. A browser is for what only a browser knows: where things are drawn, the map, and two people at once.

`bun run test:match` plays a match with four clients against the production build, and `bun run screenshots` plays one with YouTube itself.

## What happens when things go wrong

- **Leaving in the middle of a match:** the seat, the points and the pins stay, marked as away, and nobody waits for them. The server ends that player's streams at once and takes nothing from the seat until they are back, which another tab still open does by itself. The first screen offers the way back while the room is open. A new match starts without whoever left.
- **Giving up the place:** the X on that offer is the opposite of leaving. The seat goes, with its pins and its points, and a room with no seat left is deleted at once instead of after ten minutes, which is always the case of a solo one. The session in the cookie says whose seat it is, so nobody can give up another's. Without a connection the offer stays, because the seat does too.
- **Coming back from another browser:** whoever types the name of a player who is away takes that seat, points and all, and the browser that had it loses it. A name never opens the seat of someone who is there. This trusts the people who have the room's link: one of them could take the seat of a friend who dropped, which is a small price for a game with no accounts.
- **Reloading or losing the connection:** the seat, the points and the pin are kept, and a pin placed while offline is sent again until it arrives. If everyone else has confirmed, the round waits 8 seconds for the player to come back. In the lobby, a seat is given up after a minute.
- **A computer that sleeps in the lobby:** the seat is given up while the page still shows the room. When the page wakes up it asks whether it still has a seat, and takes it back if not. An action that is refused for the same reason does that too, and is then repeated, so the player never sees it. During a match nothing is taken back by itself: there a seat is only lost to the same person in another browser.
- **The host leaving:** the room passes on at once. A host who only drops has 15 seconds to come back.
- **Joining late:** the player gets the round under way.
- **A match without video controls:** the server only stores the choice, and the browser obeys it. [YouTube](youtube.md) says why that is as far as it goes.
- **A pin never confirmed:** it counts when time runs out. Losing a round for not pressing a button would feel like a bug.
- **A video that fails:** if it fails for at least half of the online players and nobody has confirmed, the round gets another video, up to three times, as long as enough videos are left for the rounds to come. A player who has seen the video play cannot report it, and 15 seconds into the round nobody can, or a report would be a way to skip a hard place. If it fails for one player of many, the others are watching it, so it stays, and that player can try again.
- **Everyone leaving:** the room is deleted after ten minutes.

## What the host decides about the room

A room has a player limit, a password, a chat that can be turned off, and is private or public. These are the room's and not the match's, so they can change while a match runs, and nobody is sent away by a change.

- **Private** means that only the link or the code leads in. **Public** puts the room in a list on the first screen while it has space and somebody is in it. The list says who hosts it and how many are in, and nothing about the match.
- **The password** is asked once per browser, so whoever was in the room comes back without it. A new password is asked of everyone again, except of who has a seat at that moment. It is checked before a name can take an empty seat. Only the host is sent it, to read it out to friends. It keeps strangers out of a game and protects nothing else, so it is kept as it was typed, in memory, for as long as the room lives.

## Players' pictures

A player is an emoji, drawn by the system. No company's logo is offered as one: the marks belong to their owners.

## Points

A round is worth up to 5,000: `5000 × e^(−distance ÷ scale)`. Everything inside the filmed area counts as a perfect guess, because a walk has no single point.

The scale is how forgiving a match is, and it follows the area being played. In a world match it is 2,000 km. In a match of one country it is a small part of that country's size, or every pin inside the country would score about the same. The optional speed bonus adds up to 10%, in proportion to the points, so speed never beats knowing.

The match ends on a podium: the best three as their own pins, the winner with the crown. Players with the same points share the place, and the next place is skipped. The result can be shared as text, without the places, so a friend who reads it can still play them.

## Drawing videos

Each round takes the continent the match has shown least, then its least shown country, then its least shown city, and only then picks a video at random. So a continent with 186 videos gets the same share of a world match as one with 81, and a six-round match visits all six. A video never repeats in a match, and one that the room has already seen is used again only when nothing else is left.

## What a page loads before it opens

A link to a room opens on its door, the form that asks for a name, so that is all the page carries. The lobby, the match and the podium load behind it while the name is typed. Someone who is let in before they arrive sees the same loading mark as while the room itself is on its way. `lazyRouteComponent` is the router's own, and reloads the page once if a file is gone.

The first screen does the same for whoever is about to play. While a name is typed it loads the code of a room, the lobby and Turnstile's script, so a tap on "Create a room" waits only for Turnstile's check and for the room. Whoever was just given a seat opens the stream at once, without asking first whether they have one.

From that tap to the first sight of the room, `runningTask` and `isRoomOpening` in `RoomService` say what is going on: the button that was pressed spins, and a bar runs along the top of the page. Nobody knows how long it takes, so the bar slows down and never says it is done.

The app reads its data with `zod/mini`, which does the same work as `zod` in a third of the size, because only the checks in use are carried. They are written as `.check(z.minLength(1))` instead of `.min(1)`. The scripts in `infra` never reach a browser and use the ordinary one.

`bun run gates` fails when a page grows 5% past `infra/quality-gates/budgets.ts`. When a page gets smaller, the number there goes down with it, or the next growth would go unseen.

The guide under the first screen comes whole from the server, and its code arrives after the form can be used. On the server it is imported directly and not on demand, or the first page after a restart would bring it in a hidden block at the end. It has its own two dictionaries, `home-guide.en.json` and `home-guide.pt-BR.json`. In `en.json` and `pt-BR.json` every page would carry them, an invitation included.

## What a search engine sees

**Each language has an address.** `/` follows the visitor: the saved choice, then the browser's language, then Portuguese. Google's crawler sends neither a cookie nor a language, so at `/` it only ever reads Portuguese. `/en` is the same screen in English for whoever has chosen nothing, and it is the page a search in English can find. The two name each other with `hreflang`, in the page and in `public/sitemap.xml`, and each signs as itself whatever the visitor reads: the canonical address of `/` is always `/`, even when a browser in English sees it in English. An address whose signals changed with the visitor would tell a crawler two stories.

**The guide under the first screen is there to be read and to be found.** The form alone has too few words for a search engine to know what the game is. It is drawn by the server, below the fold, so the first screen stays the form.

**A room is never in a search.** Its page says `noindex`. `robots.txt` must not refuse `/r/`, or a crawler would never open the page to read that. It refuses `/api/`, because the list of open rooms has the names of players, and a crawler that runs the page would index them.

`siteHead.ts` writes these tags, and the picture that a shared link shows, which an invitation has too. The address `https://mapagaio.com` is fixed there, in `robots.txt` and in the sitemap: a copy of the game on another domain changes the three.

## The map never loads when it opens

There is one map for the whole match, always drawn at the size of the screen. The small map is that same map scaled down and clipped with CSS. Opening it only changes the scale and the clip, so its tiles, its pin and its labels are already there. The credit in its corner is the one thing that would be too small to read, so the small map has its own, "© OpenStreetMap", and the full one is back when the map opens. A map that really changed size would have to fetch tiles at the moment the player wants to look at it.

The tiles are OpenFreeMap's, which need no key. `public/map/style.json` is a changed copy of its Liberty style, with its own colors, and fewer layers so it draws faster. [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) says who it comes from. The map is light in both modes, as pins read best on it. The library is the largest file of the app, so it is loaded on demand, and the home page loads it while the player types a name.

## A new theme opens from its button

`revealFrom.ts` asks the browser for a view transition and `tailwind.css` draws it: the new page opens as a circle from the button that was pressed, over a still picture of the old one. A browser without view transitions, or a player who asked for less motion, gets the new theme at once.

## The sounds of the game

A chime opens the match, a soft countdown opens each round after the first, and a clock ticks through the last 15 seconds of a round. There is no audio file: `gameSounds.ts` has the notes, and the browser's Web Audio plays them. They are loaded with a room, apart from the page, so an invitation opens no slower.

- **The chime plays once, when round one starts loading** and the player was in the lobby or on the podium. Someone who joins late, reloads or wakes up in the middle hears none. The video's own sound waits for it to end. If the browser takes over a second to wake its audio, there is no chime: a late one would play over the round.
- **The countdown plays once, when a round after the first starts loading** and the player was at the reveal before it. It has the chime's rules: a video replaced while it loads brings no second one, and the video's sound waits. The player of YouTube stays from round to round with its sound on, so the next video is muted before it loads. A refused sound in the round before does not count, because the round is about to ask for it again.
- **Two openings never play together.** A round that starts before the last opening is over ends it, even one still waiting for the audio. Each opening builds its own echo, which is taken apart when it has faded, or a long match would pile them up.
- **The clock follows the time of the round, not the snapshots.** Each snapshot corrects the clock a little, so a tick placed by the latest one could come twice. The end of the round is worked out once, and every tick counts from it. From 15 seconds to 10 it ticks once a second. From 10 on it ticks twice a second, higher and firmer, which is when the clock on the screen turns red.
- **Each tick is played when it is due,** and one that is a little late is still itself. None waits in the browser, so a confirmed pin, the end of the round or leaving the room stops them at once. A pin that could not be confirmed brings them back.
- **Leaving a room drops its sounds,** and so does a phone that takes the audio for a call. They are thrown away and not only turned down, or the next sound would bring them back.
- **One button for all the sound, and a switch for these.** The button and the volume of the video are the ones of these sounds too. The switch under the slider turns off the chime, the countdown and the clock and leaves the video alone. It cuts what is playing, and the video is heard in that same tap, because Safari may refuse it a moment later. It is saved with the volume.
- **A browser gives sound only after a tap,** so any tap or key on any page wakes it up. Who reloads and touches nothing hears nothing, and nothing is saved to be heard late.
- **The silent switch of an iPhone is respected.** iOS treats Web Audio as ambient sound, which the switch turns off. `navigator.audioSession` could change that, and is left alone on purpose.

## What is counted

PostHog tells how many people play and what breaks. Each event has one sender, so none is counted twice: the browser reports what a person does, and the server reports what a match does, which a blocker in someone's browser cannot hide.

| Event             | Sender  | With                                                                 |
| ----------------- | ------- | -------------------------------------------------------------------- |
| `$pageview`       | Browser | The page. Every room is the same page, `/r/:code`                    |
| `$pageleave`      | Browser | How long the page was open                                           |
| `$exception`      | Browser | An error nobody caught, or the one behind the "something broke" page |
| `room_created`    | Browser | `is_solo`                                                            |
| `room_joined`     | Browser |                                                                      |
| `guess_confirmed` | Browser | `is_solo`, `round_number`                                            |
| `match_started`   | Server  | `is_solo`, `player_count`, `round_count`, `round_seconds`, `scope`   |
| `match_finished`  | Server  | The same. `player_count` includes whoever left in the middle         |

**Nobody is identified.** The browser runs PostHog in cookieless mode: it stores nothing, and PostHog counts visitors by a hash that changes every day. So the same person tomorrow is a new visitor, and no event has a country. The server gives each event a random id. The types of `AnalyticsProperties` list all that an event may carry: a name, a message, a pin or the code of a room has no place in them, and `postHog.ts` cleans every address before it leaves, wherever it is: the code of a room goes, because whoever has it can enter, and so does every parameter but `utm_*`, because ad networks add ids of a person's click.

**The library never delays a page.** It is loaded after the page is drawn, and only when the server has a token. It is PostHog's slim build with error tracking added, which downloads no other script.

**Cloudflare Web Analytics counts visits too,** outside this code: Cloudflare adds its script to each page on the way out, and the script reports to `/cdn-cgi/rum` on the game's own address. Its address has a version after `beacon.min.js/`, so the content security policy allows that folder, with the slash at the end: without it, only the bare address would match and the script would be blocked. Nothing here can clean what it sends, and that includes the code of a room, so the privacy page says so.

## Where this differs from The Chatbot

- **No database and no `config`.** Rooms are in memory and there is nothing to configure.
- **No session, privacy or palette services.** There are no accounts and one theme.
- **Themes have a third choice, automatic,** which follows the device. The Chatbot always has one saved.
- **Pins have their own roles** (`pin-mine`, `pin-place`, `pin-1` to `pin-4`), named in `tailwind.css`. So a theme changes by replacing `theme.css` and the file it imports, and no component knows its name or its palette.
- **The demo rooms play by the real rules.** The Chatbot's doubles keep lists. Here they hold the domain's own `Room`, or the mock would be a second game to keep in step with the first.
- **The end-to-end tests run on a mock.** The Chatbot only takes screenshots of it.
- **The store is tested against the server in one process.** The Chatbot tests its stores on doubles and its server on a database.
- **Services are plain.** The Chatbot derives values in its stores with `computed`; no store here has a derived value.
- **A lint rule keeps the network and the browser's storage inside repositories and gateways.** The Chatbot refuses them only in services, and leaves the views to review.
- **Two habits come from favo:** a constant of a module is in PascalCase, and a service names a port before it calls it.
- **A function in an object is a method everywhere,** not only in services. One rule for the whole code is easier to keep than one for a folder.
- **CI also asks about security.** Like favo's, it checks the dependencies for known holes and the whole history for secrets. The Chatbot does neither.
- **A multi-client match runs in CI** after the gates. Realtime is where this app can break in ways unit tests do not see.
