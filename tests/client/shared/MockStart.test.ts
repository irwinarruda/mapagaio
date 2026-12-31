import { describe, expect, test } from "vitest";
import { isServerPath } from "~/client/mock/start";
import { routes } from "~/routes";

const files = (routes.children ?? []).flatMap((child) =>
  "file" in child && child.file
    ? [{ file: child.file, path: "path" in child ? (child.path ?? "/") : "/" }]
    : [],
);

describe("mock start", () => {
  const controllers = files.filter(({ file }) => /\/server\//.test(file));
  const pages = files.filter(({ file }) =>
    /(?:^|\/)client\/routes\//.test(file),
  );

  test("knows every route as a controller or a page", () => {
    expect(controllers.length).toBeGreaterThan(0);
    expect(pages.length).toBeGreaterThan(0);
    expect(controllers.length + pages.length).toBe(routes.children?.length);
  });

  test("answers every server route without building the backend", () => {
    const missed = controllers.filter(({ path }) => !isServerPath(path));
    expect(missed).toEqual([]);
  });

  test("serves every page route", () => {
    expect(pages.filter(({ path }) => isServerPath(path))).toEqual([]);
  });
});
