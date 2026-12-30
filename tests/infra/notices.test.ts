import { readdirSync, readFileSync } from "node:fs";

const notices = readFileSync("THIRD_PARTY_NOTICES.md", "utf8");

test("every library the app depends on is credited", () => {
  const { dependencies } = JSON.parse(readFileSync("package.json", "utf8"));
  const missing = Object.keys(dependencies).filter(
    (name) => !notices.includes(`| [${name}](`),
  );
  expect(missing).toEqual([]);
});

test("every font has its license beside it, and is credited", () => {
  const files = readdirSync("public/fonts");
  const licenses = files.filter((file) => file.endsWith("-OFL.txt"));
  const fonts = files.filter((file) => file.endsWith(".woff2"));
  const unlicensed = fonts.filter(
    (font) =>
      !licenses.some((file) => font.startsWith(file.replace("-OFL.txt", ""))),
  );
  expect(unlicensed).toEqual([]);
  for (const license of licenses) expect(notices).toContain(license);
});
