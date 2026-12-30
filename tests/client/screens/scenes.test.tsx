import { screen } from "@testing-library/react";
import { type Scene, Scenes } from "~/client/mock/scenes";
import { openApp, pass } from "~/tests/support/open-app";

const patienceMs = 6_500;

test.each(Object.entries<Scene>(Scenes))(
  "%s opens from its own link",
  async (_name, { path, waitFor }) => {
    const complain = vi.spyOn(console, "error");
    await openApp(path);
    await pass(100);
    const isThere = screen.queryAllByText(waitFor, { exact: false }).length > 0;
    if (!isThere) await pass(patienceMs);
    expect(
      screen.getAllByText(waitFor, { exact: false })[0],
    ).toBeInTheDocument();
    expect(complain).not.toHaveBeenCalled();
    complain.mockRestore();
  },
);
