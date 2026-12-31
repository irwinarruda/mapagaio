#!/usr/bin/env bash
set -euo pipefail

here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
app=/opt/mapagaio
deploy_user=deploy
tunnel_address=192.168.222.2
tunnel_rule='INPUT -i mapagaio-ssh -p tcp -m tcp --dport 22 -j ACCEPT'
revert_unit=mapagaio-revert
revert_after=10min
backup="/var/backups/mapagaio/$(date -u +%Y%m%dT%H%M%SZ)"

sshd_conf=/etc/ssh/sshd_config.d/00-mapagaio.conf
rules_v4=/etc/iptables/rules.v4
rules_v6=/etc/iptables/rules.v6
cloud_services=169.254.0.0/16
tailscale_v4=100.64.0.0/10
tailscale_v6=fd7a:115c:a1e0::/48
access_files=("$sshd_conf" "$rules_v4" "$rules_v6")

is_dry_run=false
is_revert_armed=false
is_changed=false
changes=0
failures=0

usage() {
  cat <<USAGE
Usage: sudo $0 [--check | --confirm | --revert <backup>]

  (nothing)   set the machine up, changing only what differs
  --check     show what would change, and change nothing
  --confirm   keep the new SSH and firewall rules; run it from a new session
  --revert    put back the SSH and firewall rules saved in <backup>
USAGE
}

fail() {
  printf 'error: %s\n' "$1" >&2
  exit 1
}

step() { printf '\n%s\n' "$1"; }

apply() {
  local what="$1"
  shift
  changes=$((changes + 1))
  if $is_dry_run; then
    printf '  would %s\n' "$what"
    return
  fi
  printf '  %s\n' "$what"
  "$@"
}

keep_copy() {
  if [[ ! -e "$1" || -e "$backup$1" ]]; then return; fi
  install -d -m 0700 "$backup"
  cp --archive --parents "$1" "$backup"
}

write_file() {
  keep_copy "$2"
  install -D -m "$3" "$1" "$2"
}

is_in_place() {
  [[ -e "$2" ]] && cmp --silent "$1" "$2" &&
    [[ "$(stat -c '%a %U' "$2")" == "${3#0} root" ]]
}

put() {
  local source="$1" target="$2" mode="$3" current=/dev/null
  is_changed=false
  if is_in_place "$source" "$target" "$mode"; then return; fi
  if [[ -e "$target" ]]; then current="$target"; fi
  is_changed=true
  apply "write $target" write_file "$source" "$target" "$mode"
  if $is_dry_run; then diff --unified "$current" "$source" | sed 's/^/    /' || true; fi
}

check_host() {
  local needed
  [[ $EUID -eq 0 ]] || fail 'run it with sudo'
  for needed in docker tailscale iptables ip6tables netfilter-persistent sshd visudo python3; do
    command -v "$needed" > /dev/null || fail "$needed is not installed"
  done
  tailscale_ssh_works ||
    fail 'Tailscale SSH is not running, and closing port 22 would lock you out'
  if systemctl is-active --quiet "$revert_unit.timer"; then
    fail 'the last run still waits for --confirm'
  fi
}

tailscale_ssh_works() {
  local settings
  tailscale status > /dev/null || return 1
  settings="$(tailscale debug prefs)" || return 1
  grep -q '"RunSSH": true' <<< "$settings"
}

is_installed() { [[ "$(dpkg-query -W -f '${Status}' "$1" 2> /dev/null)" == 'install ok installed' ]]; }

install_package() {
  apt-get update -q
  DEBIAN_FRONTEND=noninteractive apt-get install -yq "$1"
}

set_up_packages() {
  if ! is_installed unattended-upgrades; then
    apply 'install unattended-upgrades' install_package unattended-upgrades
  fi
  put "$here/files/apt.conf" /etc/apt/apt.conf.d/52mapagaio 0644
}

uses_nfs() { grep -Eq '^[^#].*\snfs4?\s' /proc/mounts /etc/fstab; }

set_up_listeners() {
  local unit
  if uses_nfs; then
    printf '  rpcbind stays: this machine mounts NFS\n'
    return
  fi
  for unit in rpcbind.socket rpcbind.service; do
    if systemctl cat "$unit" > /dev/null 2>&1 &&
      [[ "$(systemctl is-enabled "$unit" 2> /dev/null)" != masked ]]; then
      apply "stop and mask $unit" systemctl mask --now "$unit"
    fi
  done
}

docker_is_configured() {
  [[ "$(docker info --format '{{.LiveRestoreEnabled}} {{.LoggingDriver}}')" == 'true local' ]]
}

keeps_containers() { [[ "$(docker info --format '{{.LiveRestoreEnabled}}')" == true ]]; }

restart_docker() {
  systemctl reload docker
  for _ in {1..30}; do
    if keeps_containers; then break; fi
    sleep 0.5
  done
  keeps_containers || fail 'Docker did not take live-restore, so restarting it would stop containers'
  systemctl restart docker
}

merge_settings() {
  python3 - "$@" <<'PYTHON'
import json
import sys

settings = {}
for path in sys.argv[1:]:
    with open(path, encoding="utf-8") as file:
        settings.update(json.load(file))
print(json.dumps(settings, indent=2))
PYTHON
}

set_up_docker() {
  local sources=("$here/files/docker-daemon.json")
  if [[ -s /etc/docker/daemon.json ]]; then sources=(/etc/docker/daemon.json "${sources[@]}"); fi
  merge_settings "${sources[@]}" > "$work/daemon.json"
  dockerd --validate --config-file "$work/daemon.json" > /dev/null
  put "$work/daemon.json" /etc/docker/daemon.json 0644
  if $is_changed || ! docker_is_configured; then
    apply 'restart Docker, with live-restore on first so containers survive' restart_docker
  fi
}

create_swap() {
  keep_copy /etc/fstab
  fallocate --length 2G /swapfile
  chmod 0600 /swapfile
  mkswap /swapfile > /dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || printf '/swapfile none swap sw 0 0\n' >> /etc/fstab
}

set_up_swap() {
  if [[ -n "$(swapon --show --noheadings)" ]]; then return; fi
  apply 'create a 2 GB swap file' create_swap
}

set_up_clock() {
  if [[ "$(timedatectl show --property NTP --value)" == yes ]]; then return; fi
  apply 'turn on time sync' timedatectl set-ntp true
}

close_env_file() {
  chown root:root "$app/.env"
  chmod 0600 "$app/.env"
}

caddy_runs() { [[ -n "$(docker compose --project-directory "$app" ps --quiet caddy)" ]]; }

restart_caddy() { docker compose --project-directory "$app" restart caddy; }

turnstile_proxy_runs() {
  [[ -n "$(docker compose --project-directory "$app" ps --quiet turnstile-proxy)" ]]
}

restart_turnstile_proxy() {
  docker compose --project-directory "$app" restart turnstile-proxy
}

set_up_app() {
  visudo --check --quiet --file "$here/files/sudoers"
  if ! id "$deploy_user" > /dev/null 2>&1; then
    apply "create the user $deploy_user, with no password and no key" \
      useradd --create-home --shell /bin/bash "$deploy_user"
  fi
  put "$here/files/sudoers" /etc/sudoers.d/mapagaio 0440
  put "$here/compose.yaml" "$app/compose.yaml" 0644
  if [[ ! -e "$app/.env" ]]; then
    put "$here/.env.example" "$app/.env" 0600
  elif ! env_file_is_private; then
    apply "close $app/.env to everyone but root" close_env_file
  fi
  put "$here/Caddyfile" "$app/Caddyfile" 0644
  if $is_changed && caddy_runs 2> /dev/null; then
    apply 'restart Caddy, which reads its file only when it starts' restart_caddy
  fi
  put "$here/TurnstileCaddyfile" "$app/TurnstileCaddyfile" 0644
  if $is_changed && turnstile_proxy_runs 2> /dev/null; then
    apply 'restart turnstile-proxy, which reads its file only when it starts' restart_turnstile_proxy
  fi
}

guards_of() {
  if [[ "$1" == iptables ]]; then
    printf '%s\n' "${guards_v4[@]}"
  else
    printf '%s\n' "${guards_v6[@]}"
  fi
}

# Docker's own rules in the chain may end it, so the guards come before them.
desired_rules() {
  guards="$(guards_of "$1" | sed 's/^/-A /')" awk -v tunnel="${3:-}" '
    BEGIN {
      count = split(ENVIRON["guards"], guards, "\n")
      for (i = 1; i <= count; i++) is_guard[guards[i]] = 1
    }
    $0 == tunnel || $0 in is_guard || /^:DOCKER-USER / { next }
    /^-A INPUT .*--dport 22 .*-j ACCEPT/ { next }
    /^\*/ { table = $0 }
    /^-A/ && table == "*filter" && !has_chain {
      print ":DOCKER-USER - [0:0]"
      for (i = 1; i <= count; i++) print guards[i]
      has_chain = 1
    }
    /^-A INPUT .*-j REJECT/ && tunnel != "" && !has_tunnel { print tunnel; has_tunnel = 1 }
    { print }
  ' "$2"
}

save_access() {
  local file
  for file in "${access_files[@]}"; do keep_copy "$file"; done
  iptables-save --table filter > "$backup/live.v4"
  ip6tables-save --table filter > "$backup/live.v6"
  install -m 0700 "$here/setup.sh" "$backup/setup.sh"
  systemd-run --quiet --unit "$revert_unit" --on-active "$revert_after" \
    "$backup/setup.sh" --revert "$backup"
}

arm_revert() {
  if $is_revert_armed; then return; fi
  is_revert_armed=true
  apply "undo the changes below in $revert_after unless confirmed" save_access
}

put_access() {
  if is_in_place "$@"; then
    is_changed=false
    return
  fi
  arm_revert
  put "$1" "$2" "$3"
}

reload_ssh() { sshd -t && systemctl reload ssh; }

set_up_ssh() {
  put_access "$here/files/sshd.conf" "$sshd_conf" 0644
  if $is_changed; then apply 'reload sshd' reload_ssh; fi
}

close_ssh_port() {
  local tables="$1" line rule
  while read -r line; do
    read -ra rule <<< "${line#-A }"
    arm_revert
    apply "close port 22 to the internet: $tables ${rule[*]}" "$tables" --delete "${rule[@]}"
  done < <("$tables" -S INPUT | grep -Fvx -- "-A $tunnel_rule" |
    grep -E -- '--dport 22 .*-j ACCEPT' || true)
}

guard_is_live() {
  local rule
  read -ra rule <<< "$2"
  "$1" --check "${rule[@]}"
}

guards_are_live() {
  local guard
  while read -r guard; do
    guard_is_live "$1" "$guard" || return 1
  done < <(guards_of "$1")
}

insert_guard() {
  local rule
  read -ra rule <<< "$2"
  "$1" --new-chain DOCKER-USER 2> /dev/null || true
  "$1" --insert "${rule[@]}"
}

guard_containers() {
  local guard
  while read -r guard; do
    if guard_is_live "$1" "$guard" 2> /dev/null; then continue; fi
    arm_revert
    apply "guard the containers: $1 $guard" insert_guard "$1" "$guard"
  done < <(guards_of "$1")
}

# After the REJECT a rule does nothing, and Tailscale's own rule has to stay above it.
add_input_rule() {
  local tables="$1" reject
  shift
  reject="$("$tables" -S INPUT |
    awk '/^-A/ { count++ } / -j REJECT/ && !place { place = count } END { if (place) print place }')"
  if [[ -n "$reject" ]]; then
    "$tables" --insert INPUT "$reject" "$@"
  else
    "$tables" --append INPUT "$@"
  fi
}

add_input_rules_v6() {
  local line rule
  while read -r line; do
    read -ra rule <<< "${line#-A INPUT }"
    if ip6tables --check INPUT "${rule[@]}" 2> /dev/null; then continue; fi
    arm_revert
    apply "add the IPv6 rule: ${rule[*]}" add_input_rule ip6tables "${rule[@]}"
  done < <(grep '^-A INPUT' "$here/files/rules.v6")
}

tunnel_reaches_ssh() {
  local rule
  read -ra rule <<< "$tunnel_rule"
  iptables --check "${rule[@]}"
}

open_ssh_to_tunnel() {
  local rule
  if tunnel_reaches_ssh 2> /dev/null; then return; fi
  read -ra rule <<< "${tunnel_rule#INPUT }"
  arm_revert
  apply "open port 22 to the tunnel's own bridge" add_input_rule iptables "${rule[@]}"
}

set_up_firewall() {
  local tables
  grep -q '^-A INPUT -j REJECT' "$rules_v4" || fail "$rules_v4 does not end INPUT with a REJECT"
  desired_rules iptables "$rules_v4" "-A $tunnel_rule" > "$work/rules.v4"
  desired_rules ip6tables "$here/files/rules.v6" > "$work/rules.v6"
  iptables-restore --test "$work/rules.v4"
  ip6tables-restore --test "$work/rules.v6"
  put_access "$work/rules.v4" "$rules_v4" 0644
  put_access "$work/rules.v6" "$rules_v6" 0644

  add_input_rules_v6
  open_ssh_to_tunnel
  for tables in iptables ip6tables; do
    close_ssh_port "$tables"
    guard_containers "$tables"
  done
}

check() {
  local what="$1"
  shift
  if "$@" > /dev/null 2>&1; then
    printf '  ok    %s\n' "$what"
  else
    failures=$((failures + 1))
    printf '  FAIL  %s\n' "$what"
  fi
}

sshd_says() {
  local settings expected
  settings="$(sshd -T -C "user=$1,host=$2,addr=$2")" || return 1
  shift 2
  for expected in "$@"; do
    grep -Eqx "$expected" <<< "$settings" || return 1
  done
}

sshd_takes_only_keys() {
  sshd_says root 127.0.0.1 'authenticationmethods publickey' 'passwordauthentication no' \
    'kbdinteractiveauthentication no' 'permitrootlogin no'
}

tunnel_only_deploys() {
  sshd_says "$deploy_user" "$tunnel_address" 'pubkeyauthentication yes' 'forcecommand sudo .*' \
    'permittty no' 'allowtcpforwarding no' 'allowstreamlocalforwarding no' \
    'allowagentforwarding no' 'x11forwarding no' &&
    sshd_says "${SUDO_USER:-root}" "$tunnel_address" 'pubkeyauthentication no'
}

app_files_are_current() {
  is_in_place "$here/compose.yaml" "$app/compose.yaml" 0644 &&
    is_in_place "$here/Caddyfile" "$app/Caddyfile" 0644 &&
    is_in_place "$here/TurnstileCaddyfile" "$app/TurnstileCaddyfile" 0644
}

input_is_closed() {
  local rules unexpected
  rules="$("$1" -S INPUT)" || return 1
  [[ "$(tail -n 1 <<< "$rules")" == '-A INPUT -j REJECT'* ]] || return 1
  unexpected="$(grep -- '-j ACCEPT' <<< "$rules" | grep -Fvx -- "-A $tunnel_rule" |
    grep -Ev -- 'RELATED,ESTABLISHED |-p (ipv6-)?icmp |-i lo |--dport 546 ' || true)"
  [[ -z "$unexpected" ]]
}

saved_rules_load() { iptables-restore --test "$rules_v4" && ip6tables-restore --test "$rules_v6"; }

rpcbind_is_off() { uses_nfs || [[ -z "$(ss -Htuln 'sport = :111')" ]]; }

upgrades_are_on() {
  local settings
  systemctl is-enabled apt-daily-upgrade.timer || return 1
  settings="$(apt-config dump)" || return 1
  grep -Fxq 'APT::Periodic::Unattended-Upgrade "1";' <<< "$settings"
}

nothing_is_published_widely() {
  local ports
  ports="$(docker ps --format '{{.Ports}}')" || return 1
  ! grep -Eq '0\.0\.0\.0:|\[::\]:' <<< "$ports"
}

deploy_user_is_unprivileged() {
  local groups
  groups="$(id -nG "$deploy_user")" || return 1
  [[ "$groups" == "$deploy_user" ]]
}

env_file_is_private() { [[ "$(stat -c '%a %U' "$app/.env")" == '600 root' ]]; }

clock_is_synced() { [[ "$(timedatectl show --property NTPSynchronized --value)" == yes ]]; }

verify() {
  step 'Verification'
  check 'Tailscale runs, with SSH' tailscale_ssh_works
  check 'sshd takes keys only, and never root' sshd_takes_only_keys
  check "the tunnel's bridge reaches SSH" tunnel_reaches_ssh
  check "through the tunnel, SSH only runs $deploy_user's one command" tunnel_only_deploys
  check 'IPv4 is closed to the internet' input_is_closed iptables
  check 'IPv6 is closed to the internet' input_is_closed ip6tables
  check 'containers are closed to the internet and to private networks, on IPv4' guards_are_live iptables
  check 'containers are closed to the internet and to Tailscale, on IPv6' guards_are_live ip6tables
  check 'the saved firewall rules load' saved_rules_load
  check 'rpcbind does not listen' rpcbind_is_off
  check 'security upgrades install themselves' upgrades_are_on
  check 'Docker rotates logs and keeps containers through a restart' docker_is_configured
  check 'no container is published beyond this machine' nothing_is_published_widely
  check "$deploy_user exists and is in no other group" deploy_user_is_unprivileged
  check "$app holds this compose.yaml, Caddyfile and TurnstileCaddyfile" app_files_are_current
  check "$app/.env is readable by root only" env_file_is_private
  check 'the clock is synchronized' clock_is_synced
  check 'there is swap' grep -q '^/' /proc/swaps
  if [[ -e /var/run/reboot-required ]]; then
    printf '  note  an upgrade waits for a reboot\n'
  fi
}

set_up() {
  step 'Packages and security upgrades'
  set_up_packages
  step 'Listeners'
  set_up_listeners
  step 'Docker'
  set_up_docker
  step 'Swap and clock'
  set_up_swap
  set_up_clock
  step 'Deploy user and app folder'
  set_up_app
  step 'SSH'
  set_up_ssh
  step 'Firewall'
  set_up_firewall
}

summarize() {
  if $is_dry_run; then
    step "$changes changes to make, $failures checks failing. Nothing was changed."
    [[ $changes -eq 0 && $failures -eq 0 ]]
    return
  fi
  step "$changes changes made, $failures checks failing."
  if [[ -d "$backup" ]]; then printf 'What was there before is in %s\n' "$backup"; fi
  if $is_revert_armed; then
    printf 'SSH and firewall go back in %s. Open a NEW session and run:\n  sudo %s --confirm\n' \
      "$revert_after" "$here/setup.sh"
  fi
  [[ $failures -eq 0 ]]
}

confirm() {
  systemctl is-active --quiet "$revert_unit.timer" || fail 'there is nothing to confirm'
  systemctl stop "$revert_unit.timer"
  printf 'Confirmed: the SSH and firewall rules stay.\n'
}

revert() {
  local saved="$1" file is_whole=true
  [[ -f "$saved/live.v4" && -f "$saved/live.v6" ]] || fail "$saved holds no saved rules"
  iptables-restore "$saved/live.v4" || is_whole=false
  ip6tables-restore "$saved/live.v6" || is_whole=false
  for file in "${access_files[@]}"; do
    if [[ -e "$saved$file" ]]; then
      cp --archive "$saved$file" "$file" || is_whole=false
    else
      rm -f "$file" || is_whole=false
    fi
  done
  reload_ssh || is_whole=false
  systemctl stop "$revert_unit.timer" 2> /dev/null || true
  $is_whole || fail "part of $saved could not be put back: see the messages above"
  printf 'SSH and firewall are back to %s\n' "$saved"
}

case "${1:-}" in
  '') ;;
  --check) is_dry_run=true ;;
  --confirm | --revert)
    [[ $EUID -eq 0 ]] || fail 'run it with sudo'
    if [[ $1 == --confirm ]]; then confirm; else revert "${2:?which backup?}"; fi
    exit
    ;;
  *)
    usage
    exit 2
    ;;
esac

check_host
uplink="$(ip route show default |
  awk '{ for (i = 1; i < NF; i++) if ($i == "dev") { print $(i + 1); exit } }')"
[[ -n "$uplink" ]] || fail 'there is no default route, so the way to the internet is unknown'
local_network="$(ip -4 route show dev "$uplink" proto kernel scope link | awk '{ print $1; exit }')"
[[ -n "$local_network" ]] || fail "the network of $uplink is unknown"

port_guard="DOCKER-USER -i $uplink -m conntrack --ctstate NEW -j DROP"
door_guard='DOCKER-USER -i mapagaio-door -m conntrack ! --ctstate RELATED,ESTABLISHED -j DROP'
guards_v4=("$port_guard" "$door_guard")
for network in "$cloud_services" "$tailscale_v4" "$local_network"; do
  guards_v4+=("DOCKER-USER -d $network ! -i tailscale0 -m conntrack ! --ctstate RELATED,ESTABLISHED -j DROP")
done
guards_v6=(
  "$port_guard"
  "DOCKER-USER -d $tailscale_v6 ! -i tailscale0 -m conntrack ! --ctstate RELATED,ESTABLISHED -j DROP"
)
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

set_up
verify
summarize
