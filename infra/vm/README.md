# The virtual machine

One machine with Ubuntu 24.04 runs the game in Docker. It may run other services too. `setup.sh` gets it ready. Run it again whenever a file here changes: it changes only what differs, and never touches other services or containers.

```mermaid
flowchart LR
  player([Player]) --> cloudflare[Cloudflare]
  actions([GitHub Actions]) -- SSH, with a service token --> cloudflare
  cloudflare <-- outgoing tunnel --- cloudflared
  subgraph vm [The machine, with no public port]
    cloudflared -- network ingress --> caddy[Caddy] -- network app --> game
    game -- network turnstile --> turnstile[turnstile-proxy]
    cloudflared -- port 22 only --> sshd[SSH, as deploy]
  end
  turnstile -- POST siteverify only --> cf_verify[challenges.cloudflare.com]
  turnstile -- POST events only --> posthog[us.i.posthog.com]
```

## Set it up

Docker and Tailscale, with Tailscale SSH on, come first. The script refuses to run without them, because it closes port 22 to the internet.

`VM_HOST` is the name of the machine on the tailnet. It stays out of the repository.

```sh
export VM_HOST=<name of the machine>
tar -C infra/vm -cf - . | ssh ubuntu@$VM_HOST 'mkdir -p mapagaio-vm && tar -C mapagaio-vm -xf -'
ssh ubuntu@$VM_HOST sudo mapagaio-vm/setup.sh --check     # what would change
ssh ubuntu@$VM_HOST sudo mapagaio-vm/setup.sh
ssh ubuntu@$VM_HOST sudo mapagaio-vm/setup.sh --confirm   # from a new session
```

A run that changes SSH or the firewall undoes that part by itself after 10 minutes, unless `--confirm` arrives. If the new session does not open, wait. Confirm before starting containers: the undo puts back the firewall as it was, without their rules. Every file it replaces is first copied to `/var/backups/mapagaio/<time>`.

Two things are set by hand, in the consoles:

- **Oracle Cloud:** in the instance's details, edit **Instance metadata service** and allow **Version 2 only**. Version 1 gives this machine's credentials to anyone who can make it fetch an address; version 2 also asks for a header. First make sure nothing on the machine still uses version 1: the metric `InstanceMetadataRequests` tells.
- **Tailscale:** on the **Machines** page, choose **Disable key expiry** for this machine. Otherwise its key expires in some months, and with port 22 closed there is then no way in but Oracle's own console.

## What it does, and why

| Part                  | Choice                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SSH                   | Keys only, never root. This is the spare door: on the tailnet, Tailscale answers port 22 itself and the tailnet policy decides who enters.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Firewall              | Nothing comes in from the internet, on IPv4 or IPv6. Ports that Docker publishes skip the usual rules, so they get one of their own, ahead of Docker's. The files in `/etc/iptables` are edited, never saved from the live rules, which belong in part to Docker and Tailscale.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| SSH, by the tunnel    | The tunnel reaches this machine by a bridge of its own, and the firewall opens port 22 to that bridge and nothing else. There, `deploy` is the only user who may enter, and SSH runs its one command, whatever is asked: a stolen key can start the newest image again and no more.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| rpcbind               | Off, unless the machine mounts NFS.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Upgrades              | Security ones install themselves. The machine never reboots by itself, because that ends every match: the script says when a reboot is due. Docker and Tailscale come from their own repositories and are not included.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Docker                | Logs rotate, and containers survive a restart of Docker. They ask Cloudflare for names, because the cloud's own server for that is at an address they may not reach. A container made before that change needs to be made again.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Swap                  | 2 GB, so that a busy neighbor does not get the game killed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `deploy`              | A user with no password and no `docker` group, which would be root by another name. It may run three commands: pull the image, start it, and remove old images.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Caddy                 | The one door to the game, on `127.0.0.1:8300`. It compresses, fills in security headers the game did not send, hides what software answers, and sends `www` to the main address. It believes the visitor's address and protocol only from a private network, which is where the tunnel is.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `auto_https off`      | HTTPS ends at Cloudflare, and the way from there is the tunnel, which is encrypted and which only this machine opens. A certificate here would need a public port to be issued, and would protect a hop between two containers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Containers            | Read-only, with no Linux capability, no way to gain one, and limits of memory, processor and processes. Only Caddy gets two small folders in memory. None runs as root, and the images from others are pinned to their exact content.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| What containers reach | The game stays on internal networks only (`app` and `turnstile`): it cannot reach the internet, the metadata service, the tailnet, or the local network. Only `caddy` reaches the game on `app`, and `game` reaches only `turnstile-proxy` on `turnstile`, which forwards exclusively `POST /turnstile/v0/siteverify` to `https://challenges.cloudflare.com` and `POST /i/v1/analytics/events` to `https://us.i.posthog.com`, and answers `404` to everything else. Caddy reaches nothing outside either: the one network it has for its port has no NAT, and the firewall drops what tries to leave through it. Only `cloudflared` and `turnstile-proxy` go out, and only to the internet. For every container on the machine, the firewall closes the addresses of the cloud's services, which hand out this machine's credentials, the tailnet, and the local network. These rules go by destination, so a bridge with any name is covered. |
| `/opt/mapagaio`       | `compose.yaml`, `Caddyfile` and `TurnstileCaddyfile`, replaced on every run, and `.env`, created once and readable by root only. A new `Caddyfile` restarts Caddy (players reconnect by themselves and keep their rooms); a new `TurnstileCaddyfile` restarts `turnstile-proxy`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

## Run the game

GitHub Actions publishes an image for each commit on `main` that passes CI, and `.env` points at the newest. To start it, or to apply a new `compose.yaml`:

```sh
ssh ubuntu@$VM_HOST 'cd /opt/mapagaio && sudo docker compose pull && sudo docker compose up --detach --wait'
```

To run code that is not published, build it on the machine and set `MAPAGAIO_IMAGE=mapagaio:local`. Then start it without `pull`:

```sh
git archive HEAD | ssh ubuntu@$VM_HOST docker build -t mapagaio:local -
```

It answers on `127.0.0.1:8300` of the machine only. To try it from the tailnet, and to stop that:

```sh
ssh ubuntu@$VM_HOST tailscale serve --bg --https=8443 8300
ssh ubuntu@$VM_HOST tailscale serve --https=8443 off
```

`PINO_URL=<url> bun run test:match` plays a match against it.

## Go public

Everything here is in Cloudflare's free plans. The one called Zero Trust asks for a payment method even so, and charges nothing for up to 50 users.

1. Add `mapagaio.com` to Cloudflare.
2. In **Networking > Tunnels**, open the tunnel and add two published applications: `mapagaio.com` and `www.mapagaio.com`, both to `http://caddy:80`.
3. Set what the [edge](#at-cloudflares-edge) refuses.
4. In **Turnstile**, create a **Managed** widget for `mapagaio.com` and `www.mapagaio.com`.
5. In `/opt/mapagaio/.env`, fill `CLOUDFLARE_TUNNEL_TOKEN`, `TURNSTILE_SITE_KEY`, and `TURNSTILE_SECRET`, and set `COMPOSE_PROFILES=tunnel`. Start the game again.

### Enabling Turnstile on an existing VM before deploying

Because the VM takes `compose.yaml` and `TurnstileCaddyfile` only from `setup.sh` (never from a deploy), apply the VM changes **before** merging/deploying the Turnstile release. This preparation is safe for the currently running image (it ignores the new environment variables):

1. In Cloudflare **Turnstile**, create a **Managed** widget for `mapagaio.com` and `www.mapagaio.com` and note its Site Key and Secret Key.
2. Copy `infra/vm` to the VM and run `setup.sh` (only app files change; no SSH or firewall changes are made):

   ```sh
   tar -C infra/vm -cf - . | ssh ubuntu@$VM_HOST 'mkdir -p mapagaio-vm && tar -C mapagaio-vm -xf -'
   ssh ubuntu@$VM_HOST sudo mapagaio-vm/setup.sh --check
   ssh ubuntu@$VM_HOST sudo mapagaio-vm/setup.sh
   ```

3. Add `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET` to `/opt/mapagaio/.env` on the VM (mode `0600`, root-owned). Never commit or print the secret.
4. Bring up the updated compose stack so `turnstile-proxy` starts and the environment variables are attached (compatible with the currently running image):

   ```sh
   ssh ubuntu@$VM_HOST 'cd /opt/mapagaio && sudo docker compose up --detach --wait'
   ```

5. Merge and deploy the new image. Production fails closed (HTTP 403) if `TURNSTILE_SECRET` is missing or uses a Cloudflare test key.

### Turning on the usage statistics on an existing VM

What they are is in [Hosting](../../docs/hosting.md#usage-statistics). As with Turnstile, apply the VM changes **before** deploying the release:

1. Copy `infra/vm` to the VM and run `setup.sh`, as above. It writes the new `compose.yaml` and `TurnstileCaddyfile`, and restarts `turnstile-proxy`, which takes a second.
2. Add `POSTHOG_TOKEN=phc_…` to `/opt/mapagaio/.env`. `setup.sh` never changes that file once it exists.
3. Deploy. To apply it without a deploy, run `sudo docker compose up --detach --wait` in `/opt/mapagaio`. Either one starts the game again, which ends the matches under way.

To turn them off, empty the token and start the game again.

Whoever controls the Cloudflare account decides where the tunnel leads, so that account needs two-factor authentication.

## Deploy from GitHub

The order matters: a name that leads to SSH must be protected before it exists.

1. In **Zero Trust > Access controls > Service credentials**, create a service token. It expires, and deploys stop on that day.
2. In **Access controls > Applications**, add a self-hosted application for `ssh.mapagaio.com`. Give it one policy, with the action **Service Auth**, that includes only that token.
3. In the tunnel, publish `ssh.mapagaio.com` to `ssh://host.docker.internal:22`, and turn on **Protect with Access**, so that the tunnel checks the token again on this side.
4. Create the key, and leave its public half on the machine:

   ```sh
   ssh-keygen -t ed25519 -N '' -C deploy -f deploy-key
   ssh ubuntu@$VM_HOST 'sudo tee /etc/ssh/mapagaio_deploy.pub' < deploy-key.pub
   ssh ubuntu@$VM_HOST cat /etc/ssh/ssh_host_ed25519_key.pub   # for DEPLOY_SSH_KNOWN_HOSTS
   ```
5. On GitHub, create the environment `production`, allow only the branch `main` in it, and add these secrets there. Then delete `deploy-key`.

   | Secret                                           | Value                                                                                  |
   | ------------------------------------------------ | -------------------------------------------------------------------------------------- |
   | `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET` | The two halves of the service token                                                    |
   | `DEPLOY_SSH_HOST`                                | `ssh.mapagaio.com`                                                                     |
   | `DEPLOY_SSH_KEY`                                 | The content of `deploy-key`                                                            |
   | `DEPLOY_SSH_KNOWN_HOSTS`                         | `ssh.mapagaio.com`, a space, and the first two words of the machine's public key above |
6. The first image is published as private. In the settings of the package, make it public, or else run `sudo docker login ghcr.io` on the machine.
7. Create the repository variable `DEPLOY_ENABLED` with the value `true`. Until then the workflow publishes the image and stops there.

**Every deploy ends the matches under way.** To choose the moment, add yourself to the environment as a required reviewer: each deploy then waits for your approval.

**To go back to an older version,** put its commit in place of `latest` in `MAPAGAIO_IMAGE`, and start the game again.

The machine takes `compose.yaml`, `Caddyfile`, `TurnstileCaddyfile` and its own setup only from `setup.sh`, and never from a deploy.

## At Cloudflare's edge

Cloudflare absorbs floods of traffic by itself, on every plan and with no limit. The rest is set by hand:

| Setting                           | Where                       | Value                                                                                                                                  |
| --------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Encryption mode                   | SSL/TLS > Overview          | Full (strict). The tunnel is encrypted in any mode; this one is for any other name you add.                                            |
| Always Use HTTPS                  | SSL/TLS > Edge Certificates | On                                                                                                                                     |
| HSTS                              | SSL/TLS > Edge Certificates | On, 12 months, without subdomains and without preload. The game already sends the same; this covers what Cloudflare answers by itself. |
| Free Managed Ruleset              | Security > Settings         | On. It stops the attacks everyone is trying.                                                                                           |
| Rate limiting, the only free rule | Security > Security rules   | See below                                                                                                                              |
| Custom rule                       | Security > Security rules   | See below                                                                                                                              |
| Bot Fight Mode                    | Security > Settings         | On last, and only if deploys still work. See below.                                                                                    |

**The rate limit** covers creating and joining a room. The free plan matches only the path, not the method, and counts for each address over 10 seconds. So this rule also counts the list of open rooms, which the first page asks for every 10 seconds. A school of 50 behind one address stays under it. Block above **150 requests in 10 seconds**:

```txt
(http.request.uri.path eq "/api/v1/rooms") or
(starts_with(http.request.uri.path, "/api/v1/rooms/") and ends_with(http.request.uri.path, "/me"))
```

It stops a flood from reaching the machine. The finer limits, such as 10 new rooms a minute, are [the server's own](../../docs/hosting.md#what-the-server-refuses).

**The custom rule** shows a check, sometimes a captcha, to traffic that no player sends. Action: **Managed Challenge**.

```txt
(http.host ne "ssh.mapagaio.com" and not cf.client.bot and (
  ip.src.country eq "T1" or
  http.user_agent eq "" or
  lower(http.user_agent) contains "curl/" or
  lower(http.user_agent) contains "python" or
  lower(http.user_agent) contains "go-http-client" or
  lower(http.user_agent) contains "scrapy" or
  http.request.uri.path contains ".php" or
  http.request.uri.path contains "/wp-" or
  http.request.uri.path contains "/.env" or
  http.request.uri.path contains "/.git"
))
```

`T1` is the Tor network. A challenge is a page, so only a browser that opens a page can pass it: do not aim a rule at `/api/` alone, or the game breaks for whoever matches.

**Bot Fight Mode has no exceptions.** No rule can leave `ssh.mapagaio.com` out of it, and GitHub's machines look like bots. Turn it on after the first deploy works, and run the Deploy workflow by hand. If its last step can no longer connect, turn it off: the custom rule does most of the same work, and does leave SSH out.

**The stream passes as it is.** Cloudflare cuts an answer that is silent for about 100 seconds (its documentation now says 125), and the game writes every 15. The stream is marked `no-transform`, so neither Cloudflare nor Caddy compresses it, and Caddy sends each piece on at once.

### When an attack gets through

Under Attack mode makes every visitor pass a check first. In the dashboard, it is a switch on the overview of the domain. By the API, with a token that may edit the zone's settings:

```sh
curl --request PATCH "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/settings/security_level" \
  --header "Authorization: Bearer $CLOUDFLARE_API_TOKEN" --json '{"value":"under_attack"}'
```

Send `"medium"` to turn it off. While it is on, whoever is playing may have to reload the page, because the game's own requests cannot answer a check. Deploys stop too. To keep them, create a configuration rule once, for the host `ssh.mapagaio.com`, with the security level **Essentially off**.
