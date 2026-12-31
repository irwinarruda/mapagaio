import { getRequestIP } from "@tanstack/react-start/server";

const MaxAddressLength = 64;
const NetworkGroups = 4;
const PrivateAddress =
  /^(?:127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1$|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:)/i;

export function readClientIp(request: Request) {
  const peer = readPeerAddress();
  if (peer && !PrivateAddress.test(peer)) {
    return peer.slice(0, MaxAddressLength);
  }
  const forwarded =
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",").at(-1);
  const resolved = forwarded?.trim() || peer;
  return resolved ? resolved.slice(0, MaxAddressLength) : undefined;
}

export function readClientAddress(request: Request) {
  return toNetwork(readClientIp(request) ?? "unknown");
}

function readPeerAddress() {
  try {
    return getRequestIP()?.replace(/^::ffff:/i, "");
  } catch {
    return undefined;
  }
}

function toNetwork(address: string) {
  const text = address.slice(0, MaxAddressLength).toLowerCase();
  if (!text.includes(":")) return text;
  const [head = "", tail] = text.split("::");
  const groups = head.split(":").filter(Boolean);
  if (tail !== undefined) {
    while (groups.length < NetworkGroups) groups.push("0");
  }
  return groups
    .slice(0, NetworkGroups)
    .map((group) => group.replace(/^0+(?=.)/, ""))
    .join(":");
}
