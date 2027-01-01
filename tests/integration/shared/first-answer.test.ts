import { Visitor, withBackend } from "~/tests/support/backend";

withBackend();

/** Each test file has its own modules, so this one is a server that has just started. Keep it to one test. */
test("the first answer after a restart already has the guide in its place", async () => {
  const response = await new Visitor().fetch("/en", {
    headers: {
      accept: "text/html",
      "user-agent": "Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0.0.0",
    },
  });
  const page = await response.text();
  expect(page).toContain("Is it like GeoGuessr?");
  expect(page).not.toMatch(/<div hidden="" id="S:|<div hidden id="S:/);
  expect(page).not.toContain('<template id="B:');
});
