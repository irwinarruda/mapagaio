# Hosting

Mapagaio is one process that answers HTTP and holds every room in its memory. What it asks of a host follows from those two facts.

**It needs a server that stays up.** A platform that runs a function per request, or that sleeps when idle, does not work: the next request would reach a process that has never heard of the room. A small virtual machine, a container or a machine at home all do.

**It needs exactly one instance.** Two copies behind a load balancer would each have half of the rooms. One is enough for a long time: an update for a room of 50 is a few kilobytes for each player, and the videos and the map come from YouTube and OpenFreeMap, never from this server.

**A restart ends every match.** Players see that the room is gone. Deploy when nobody is playing. Asked to stop, the process takes up to 5 seconds, which it gives to the open connections.

**A proxy in front must let the stream through.** Each player holds one long answer open.

- Do not buffer or compress `text/event-stream`. The server already sends `X-Accel-Buffering: no` and `Cache-Control: no-transform`, which Nginx and most proxies obey.
- Allow idle connections of more than 15 seconds. The server writes a heartbeat at that interval. Cloudflare allows about 100.
- Use HTTP/2 to the browser. On HTTP/1.1 a browser opens at most six connections to one address, and every open tab of the game keeps one.

**It should be HTTPS.** Copying the invitation link only works in a secure page, and so does the phone's share button. The session cookie is marked secure when the request arrived over HTTPS, which a proxy says with `X-Forwarded-Proto`.

**What it needs to run:** Bun, the `.output` folder that `bun run build` creates, `PORT`, `HOST`, `TURNSTILE_SITE_KEY`, and `TURNSTILE_SECRET` (plus optional `TURNSTILE_VERIFY_URL` when verifying through a restricted egress proxy, as on the VM). `POSTHOG_TOKEN` is optional and turns on the [usage statistics](#usage-statistics). No database or disk storage. The build always makes the Node flavor of the server, which Bun runs too. Left to choose, it makes another one where Node is not installed, as in the Docker image, and that one closes a stream that is quiet for 10 seconds.

The `Dockerfile` packs all of this, and [infra/vm](../infra/vm/README.md) sets up the machine that runs it, with Caddy in front of the game and Cloudflare in front of Caddy.

## Usage statistics

The game reports to [PostHog](https://posthog.com) only when the server has a token. Development, the mock and the tests have none, so they send nothing.

| Variable        | Value                                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `POSTHOG_TOKEN` | The project token, `phc_…`. It is public, because every page carries it. It is read when the server starts, not in the build |
| `POSTHOG_HOST`  | Where the server sends its own events. Optional: PostHog's US cloud, or the restricted proxy on the VM                       |

The PostHog project needs **cookieless tracking** turned on, or PostHog discards what the browsers send. The browsers always report to `https://us.i.posthog.com`, the one address the content security policy allows for it. A project in another region changes it in `postHog.ts` and `security-headers.ts`.

[Architecture](architecture.md#what-is-counted) lists the events.

## When one process is not enough

The rooms are behind `RoomRepository` and the timers behind `SchedulerGateway`. Surviving a restart means saving the room on each change and loading it back. More than one instance also needs every request for a room to reach the same one, by its code, or a shared channel such as Redis between them. Neither is worth building before there is a reason.

## What the server refuses

Creating a room (multiplayer or solo) and joining a room are protected by a managed Cloudflare Turnstile check verified on the server (`POST https://challenges.cloudflare.com/turnstile/v0/siteverify`, checking `success === true`, expected action, and approved hostname, failing closed on missing/invalid tokens, timeouts, or errors). Returning players reconnecting or reloading the same room are not asked again. Chat keeps its own per-player burst rate limit (`6` messages per `8` seconds) without a captcha per message, since everyone in the room has already passed Turnstile.

In addition, the server counts requests by address. `request-limits.ts` holds the numbers.

| What                            | Limit for one address                                                    | Why                                                                             |
| ------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Requests of any kind            | 600 in 10 seconds                                                        | A flood costs the processor every player shares                                 |
| New rooms                       | 10 a minute                                                              | Each room takes memory for at least ten minutes                                 |
| Wrong codes and wrong passwords | 30 a minute, and then no room answers that address until the minute ends | A code has five letters: without this, a script finds a private room in minutes |
| Open streams                    | 120 at once                                                              | Each one is a connection and a copy of the room on every change                 |

The server also holds at most 2,000 rooms and then says it is full, drops a stream whose reader is more than 1 MB behind, and refuses a command that another site made the browser send.

**An address is the network a visitor comes from.** For IPv6 it is the first half, because one home is given the whole second half. Fifty players in one school share one address, and the limits are sized for them.

**A proxy has to say who the visitor is.** Behind one, every connection comes from the proxy. So when the connection comes from a private address, as it does from Caddy in the same Docker network, the server believes `CF-Connecting-IP`, or else the last address of `X-Forwarded-For`. From a public address those headers are ignored, because anyone could write them. A proxy on another public machine would make every player one visitor, and this rule would need its address.

These limits keep one address from taking the game down. They do not stop someone with thousands of addresses: that is the work of the proxy. [What to set at Cloudflare](../infra/vm/README.md#at-cloudflares-edge) has its rate limit, its captcha and what to do during an attack.

**What is accepted as it is.** Whoever has the link of a room can take the seat of a player who is away, the host's included, by typing that name. A browser can find out which video is playing before the reveal, as [YouTube](youtube.md) says. The password of a room is kept as typed and shown to its host. All three are the price of a game with no accounts, among people who share a link.
