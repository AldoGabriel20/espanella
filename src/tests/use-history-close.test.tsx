import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useHistoryClose } from "@/lib/use-history-close";

function Overlay() {
  const [open, setOpen] = useState(false);
  useHistoryClose(open, () => setOpen(false));
  return (
    <div>
      <button onClick={() => setOpen((o) => !o)}>toggle</button>
      {open && <p>overlay</p>}
    </div>
  );
}

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

describe("useHistoryClose", () => {
  it("TC-HIS-01 Back closes the overlay and the page stays", async () => {
    const user = userEvent.setup();
    render(<Overlay />);
    const before = window.history.length;
    await user.click(screen.getByText("toggle"));
    expect(screen.getByText("overlay")).toBeInTheDocument();
    expect(window.history.length).toBe(before + 1);
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByText("overlay")).not.toBeInTheDocument());
    expect(screen.getByText("toggle")).toBeInTheDocument();
  });

  it("TC-HIS-02 closing from the UI removes the extra entry", async () => {
    const user = userEvent.setup();
    render(<Overlay />);
    const startState = window.history.state;
    await user.click(screen.getByText("toggle"));
    expect(window.history.state).toMatchObject({ hlOverlay: true });
    await user.click(screen.getByText("toggle"));
    await flush();
    expect(window.history.state).toBe(startState);
    expect(screen.queryByText("overlay")).not.toBeInTheDocument();
  });

  it("TC-HIS-03 rapid open and close does not pile up entries or reopen anything", async () => {
    const user = userEvent.setup();
    render(<Overlay />);
    await flush();
    const before = window.history.length;
    for (let i = 0; i < 5; i++) {
      await user.click(screen.getByText("toggle"));
      await user.click(screen.getByText("toggle"));
    }
    await flush();
    expect(window.history.length).toBeLessThanOrEqual(before + 1);
    expect(screen.queryByText("overlay")).not.toBeInTheDocument();
    await user.click(screen.getByText("toggle"));
    expect(screen.getByText("overlay")).toBeInTheDocument();
  });

  it("does not call back when the user already navigated away", async () => {
    const user = userEvent.setup();
    const back = vi.spyOn(window.history, "back");
    render(<Overlay />);
    await user.click(screen.getByText("toggle"));
    window.history.pushState({ other: true }, "");
    await user.click(screen.getByText("toggle"));
    expect(back).not.toHaveBeenCalled();
    back.mockRestore();
  });

  it("removes its listener on unmount", async () => {
    const user = userEvent.setup();
    const view = render(<Overlay />);
    await user.click(screen.getByText("toggle"));
    const remove = vi.spyOn(window, "removeEventListener");
    view.unmount();
    expect(remove).toHaveBeenCalledWith("popstate", expect.any(Function));
    remove.mockRestore();
  });
});
