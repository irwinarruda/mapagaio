# The virtual machine

One machine with Ubuntu 24.04 runs the game in Docker. It may run other services too. `setup.sh` gets it ready. Run it again whenever a file here changes: it changes only what differs, and never touches other services or containers.

```mermaid
flowchart LR
  player([Player]) --> cloudflare[Cloudflare] <-- outgoing tunnel --- cloudflared
  subgraph vm [The machine, with no public port]
    cloudflared --> game
  end
  actions([GitHub Actions]) -- Tailscale SSH, as deploy --> vm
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

## What it does, and why

| Part            | Choice                                                                                                                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SSH             | Keys only, never root. This is the spare door: on the tailnet, Tailscale answers port 22 itself and the tailnet policy decides who enters.                                                                                                                                      |
| Firewall        | Nothing comes in from the internet, on IPv4 or IPv6. Ports that Docker publishes skip the usual rules, so they get one of their own, ahead of Docker's. The files in `/etc/iptables` are edited, never saved from the live rules, which belong in part to Docker and Tailscale. |
| rpcbind         | Off, unless the machine mounts NFS.                                                                                                                                                                                                                                             |
| Upgrades        | Security ones install themselves. The machine never reboots by itself, because that ends every match: the script says when a reboot is due. Docker and Tailscale come from their own repositories and are not included.                                                         |
| Docker          | Logs rotate, and containers survive a restart of Docker.                                                                                                                                                                                                                        |
| Swap            | 2 GB, so that a busy neighbor does not get the game killed.                                                                                                                                                                                                                     |
| `deploy`        | A user with no password, no key and no `docker` group, which would be root by another name. It may run three commands: pull the image, start it, and remove old images.                                                                                                         |
| `/opt/mapagaio` | `compose.yaml`, replaced on every run, and `.env`, created once and readable by root only.                                                                                                                                                                                      |

## Run the game

Until a registry has the image, build it on the machine, from the committed code:

```sh
git archive HEAD | ssh ubuntu@$VM_HOST docker build -t mapagaio:local -
ssh deploy@$VM_HOST sudo docker compose up --detach --wait
```

It answers on `127.0.0.1:8300` of the machine only. To try it from the tailnet, and to stop that:

```sh
ssh ubuntu@$VM_HOST tailscale serve --bg --https=8443 8300
ssh ubuntu@$VM_HOST tailscale serve --https=8443 off
```

`PINO_URL=<url> bun run test:match` plays a match against it.

## Go public

1. Put your domain on Cloudflare.
2. Create a tunnel there, with your domain pointing to `http://game:3000`.
3. Add a rate limit for `POST /api/v1/rooms`, as a second wall in front of [the server's own](../../docs/hosting.md#what-the-server-refuses). The server reads the visitor's address from the header Cloudflare writes.
4. In `/opt/mapagaio/.env`, fill `CLOUDFLARE_TUNNEL_TOKEN` and set `COMPOSE_PROFILES=tunnel`. Start the game again.

## Deploy from GitHub

1. Publish an image for the machine's processor to a registry, and put its address in `MAPAGAIO_IMAGE`. A private one also needs `sudo docker login` on the machine.
2. Create `tag:ci` in the tailnet policy, with a [federated identity](https://tailscale.com/kb/1276/tailscale-github-action) for the repository, so that there is no key to keep.
3. Tag the machine, for example `tag:server`. Tailscale lets a tagged device open SSH only to another tagged one. **A tagged machine stops being yours in the policy, so add your own rule in the same edit, or you are locked out:**

   ```json
   "ssh": [
     { "action": "accept", "src": ["autogroup:admin"], "dst": ["tag:server"], "users": ["ubuntu", "deploy"] },
     { "action": "accept", "src": ["tag:ci"], "dst": ["tag:server"], "users": ["deploy"] }
   ]
   ```

   Allow `tag:ci` to reach only port 22 of `tag:server`. The policy a tailnet starts with lets every device reach every other. Anything else the machine serves on the tailnet needs a rule too.
4. The job then runs:

   ```sh
   ssh deploy@$VM_HOST 'sudo docker compose pull && sudo docker compose up --detach --wait && sudo docker image prune --force'
   ```
