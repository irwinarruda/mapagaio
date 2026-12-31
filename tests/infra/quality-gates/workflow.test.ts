import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { ReportMarker } from "~/infra/quality-gates/report";

const root = path.resolve(import.meta.dirname, "..", "..", "..");
const workflow = readFileSync(
  path.join(root, ".github/workflows/ci.yaml"),
  "utf8",
);
const videoWorkflow = readFileSync(
  path.join(root, ".github/workflows/add-video.yaml"),
  "utf8",
);
const deployWorkflow = readFileSync(
  path.join(root, ".github/workflows/deploy.yaml"),
  "utf8",
);
const reportScript = readFileSync(
  path.join(root, "infra/scripts/quality-report.ts"),
  "utf8",
);
const [, jobsText = ""] = workflow.split("\njobs:\n");
const checkJobs = [...jobsText.matchAll(/^ {2}([\w-]+):$/gm)]
  .map(([, job]) => job)
  .filter((job) => job !== "quality" && job !== "comment");
const commentScript = (workflow.split("        run: |\n").at(-1) ?? "").replace(
  /^ {10}/gm,
  "",
);
const fakeGh = `#!/bin/bash
case "$*" in
  *"/pulls/70 "*) echo "$HEAD_SHA" ;;
  *"--paginate"*) printf "$COMMENT_IDS" ;;
  *)
    if [ -n "$REFUSAL" ]; then echo "$REFUSAL" >&2; exit 1; fi
    echo "$*" > written.txt
    ;;
esac
`;

describe("quality job", () => {
  test("runs in a cancelled run too, because GitHub accepts a skipped check", () => {
    expect(workflow).toMatch(/^ {2}quality:\n {4}if: \$\{\{ always\(\) \}\}$/m);
  });
});

describe("pull request comment", () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), "quality-comment-"));
    writeFileSync(path.join(directory, "gh"), fakeGh, { mode: 0o755 });
    writeFileSync(path.join(directory, "comment.md"), "The report");
  });

  afterEach(() => {
    rmSync(directory, { recursive: true });
  });

  function publish(environment: Record<string, string> = {}) {
    const { status } = spawnSync(
      "bash",
      ["--noprofile", "--norc", "-eo", "pipefail", "-c", commentScript],
      {
        cwd: directory,
        env: {
          ...process.env,
          PATH: `${directory}:${process.env.PATH}`,
          REPO: "owner/app",
          PR: "70",
          RUN_URL: "https://example.com/run",
          COMMIT_SHA: "new",
          HEAD_SHA: "new",
          COMMENT_IDS: "",
          REFUSAL: "",
          ...environment,
        },
      },
    );
    const written = path.join(directory, "written.txt");
    return {
      status,
      request: existsSync(written) ? readFileSync(written, "utf8") : undefined,
      body: readFileSync(path.join(directory, "comment.md"), "utf8"),
    };
  }

  test("is created once and edited in place after that", () => {
    expect(publish().request).toContain(
      "--method POST repos/owner/app/issues/70/comments",
    );
    expect(publish({ COMMENT_IDS: "11\\n22\\n" }).request).toContain(
      "--method PATCH repos/owner/app/issues/comments/11 ",
    );
  });

  test("is left alone by a run for an older commit", () => {
    expect(publish({ COMMIT_SHA: "old" })).toMatchObject({
      status: 0,
      request: undefined,
    });
  });

  test("says the report is missing without calling the checks failed", () => {
    rmSync(path.join(directory, "comment.md"));
    const { status, body } = publish();

    expect(status).toBe(0);
    expect(body.startsWith(`${ReportMarker}\n`)).toBe(true);
    expect(body).toContain("No report");
    expect(body).toContain("https://example.com/run");
    expect(body).not.toContain("Fail");
  });

  test("fails the job when GitHub refuses to write it", () => {
    expect(publish({ REFUSAL: "HTTP 403: rate limit" }).status).toBe(1);
  });
});

describe("the CI workflow", () => {
  test("requires every job, and the report shows each one", () => {
    const [, needed = ""] = /needs: \[(.+)\]/.exec(jobsText) ?? [];
    const reported = [...reportScript.matchAll(/resultOf\("(.+?)"\)/g)];

    expect(checkJobs.length).toBeGreaterThan(0);
    expect(needed.split(", ")).toEqual(checkJobs);
    expect(reported.map(([, job]) => job).toSorted()).toEqual(
      checkJobs.toSorted(),
    );
  });

  test("only the comment may write, and only to the pull request", () => {
    expect(workflow).toContain("\npermissions:\n  contents: read\n");
    expect(workflow.match(/\S+: write$/gm)).toEqual(["pull-requests: write"]);
  });

  test("a job that is run again replaces what its first try uploaded", () => {
    const uploads = jobsText.split("actions/upload-artifact@").slice(1);

    expect(uploads.length).toBeGreaterThan(0);
    for (const upload of uploads) {
      expect(upload.split("- uses:")[0]).toContain("overwrite: true");
    }
  });
});

test("every action is pinned to a commit, because a tag can be moved", () => {
  const used =
    `${workflow}${videoWorkflow}${deployWorkflow}`.match(/uses: .+/g) ?? [];

  expect(used.length).toBeGreaterThan(0);
  expect(used.filter((use) => !/@[0-9a-f]{40} # v\d/.test(use))).toEqual([]);
});
