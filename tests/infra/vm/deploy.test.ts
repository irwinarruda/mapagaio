import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "..", "..");

function read(file: string) {
  return readFileSync(path.join(root, file), "utf8");
}

const workflow = read(".github/workflows/deploy.yaml");
const compose = read("infra/vm/compose.yaml");
const turnstileCaddy = read("infra/vm/TurnstileCaddyfile");
const setup = read("infra/vm/setup.sh");
const ssh = read("infra/vm/files/sshd.conf");
const sudoers = read("infra/vm/files/sudoers").replaceAll(/\\\n\s*/g, "");

test("an image is published only for a push that passed CI", () => {
  expect(workflow).toContain("github.event.workflow_run.event == 'push'");
  expect(workflow).toContain("workflow_run.conclusion == 'success'");
});

test("images from others are pinned to their content", () => {
  const images = compose.match(/image: (?!\$).+/g) ?? [];

  expect(images).toHaveLength(3);
  expect(
    images.filter((image) => !/@sha256:[0-9a-f]{64}$/.test(image)),
  ).toEqual([]);
});

describe("a deploy over SSH", () => {
  const [, command = ""] = /ForceCommand (.+)/.exec(ssh) ?? [];

  test("asks for the one command that the machine runs", () => {
    expect(command).not.toBe("");
    expect(workflow).toContain(`'${command}'`);
  });

  test("needs only what deploy may run as root", () => {
    const [, list = ""] = /MAPAGAIO_DEPLOY = (.+)/.exec(sudoers) ?? [];
    const allowed = list.split(",").map((entry) => entry.trim());

    expect(
      command
        .split(" && ")
        .map((step) => step.replace(/^sudo docker/, "/usr/bin/docker")),
    ).toEqual(allowed);
  });

  test("waits until the repository says the machine is ready", () => {
    expect(workflow).toContain("vars.DEPLOY_ENABLED == 'true'");
  });
});

describe("the networks", () => {
  function networksOf(service: string) {
    const [, block = ""] =
      new RegExp(`^ {2}${service}:\\n((?: {4}.*\\n)+)`, "m").exec(compose) ??
      [];
    return /networks: \[(.+)\]/.exec(block)?.[1]?.split(", ");
  }

  test("leave the game on internal networks only, and the tunnel with no way to it", () => {
    expect(networksOf("game")).toEqual(["app", "turnstile"]);
    expect(compose).toContain("\n  app: { internal: true }\n");
    expect(compose).toContain("\n  turnstile: { internal: true }\n");
    expect(networksOf("cloudflared")).not.toContain("app");
    expect(networksOf("cloudflared")).not.toContain("turnstile");
  });

  test("restrict turnstile-proxy to Cloudflare siteverify and PostHog events", () => {
    expect(networksOf("turnstile-proxy")).toEqual(["turnstile", "egress"]);
    expect(
      turnstileCaddy.match(/(?<=\t)(?:method|path|reverse_proxy) .+/g),
    ).toEqual([
      "method POST",
      "path /turnstile/v0/siteverify",
      "reverse_proxy https://challenges.cloudflare.com {",
      "method POST",
      "path /i/v1/analytics/events",
      "reverse_proxy https://us.i.posthog.com {",
    ]);
    expect(turnstileCaddy).toContain("respond 404");
  });

  test("give Caddy only one that is not internal, which the firewall closes", () => {
    expect(networksOf("caddy")).toEqual(["app", "ingress", "door"]);
    expect(compose).toContain("\n  ingress: { internal: true }\n");
    expect(compose).toContain("bridge.name: mapagaio-door\n");
    expect(setup).toContain("DOCKER-USER -i mapagaio-door ");
  });
});

describe("the tunnel's way to SSH", () => {
  test("has the same name in Docker and in the firewall", () => {
    expect(compose).toContain("bridge.name: mapagaio-ssh ");
    expect(setup).toContain("INPUT -i mapagaio-ssh ");
  });

  test("has the same addresses in Docker and in SSH", () => {
    const [, subnet] = /subnet: ([\d./]+)/.exec(compose) ?? [];

    expect(subnet).toBeDefined();
    expect(ssh).toContain(`Match Address ${subnet} User *,!deploy`);
  });
});

test("only Caddy has a port, and only on the machine itself", () => {
  expect(compose.match(/ports: .+/g)).toEqual(['ports: ["127.0.0.1:8300:80"]']);
});
