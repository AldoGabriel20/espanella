import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider, useTheme } from "@/components/theme/ThemeProvider";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { id } from "@/content/id";

function mockOS(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Set<() => void>();
  window.matchMedia = vi.fn(() => ({
    get matches() {
      return dark;
    },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  })) as unknown as typeof window.matchMedia;
  return {
    set(next: boolean) {
      dark = next;
      listeners.forEach((l) => l());
    },
    listeners,
  };
}

const isDark = () => document.documentElement.classList.contains("dark");
const Probe = () => <span data-testid="theme">{useTheme().theme}</span>;

beforeEach(() => {
  document.cookie = "hl_theme=; max-age=0; path=/";
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
});
afterEach(() => vi.restoreAllMocks());

describe("ThemeProvider", () => {
  it.each([
    [true, true, "dark"],
    [false, false, "light"],
  ])("TC-THM-01 system follows the OS (dark OS: %s)", async (osDark, expected, scheme) => {
    mockOS(osDark);
    const setter = vi.spyOn(document, "cookie", "set");
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    await waitFor(() => expect(isDark()).toBe(expected));
    expect(screen.getByTestId("theme")).toHaveTextContent("system");
    expect(document.documentElement.style.colorScheme).toBe(scheme);
    expect(setter).not.toHaveBeenCalled();
  });

  it("TC-THM-02 choosing Dark writes the cookie and survives a remount", async () => {
    mockOS(false);
    const user = userEvent.setup();
    const setter = vi.spyOn(document, "cookie", "set");
    const view = render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );
    await user.click(screen.getByRole("button", { name: new RegExp(id.theme.label) }));
    await user.click(await screen.findByRole("menuitemradio", { name: id.theme.dark }));
    await waitFor(() => expect(isDark()).toBe(true));
    const written = setter.mock.calls.map((c) => String(c[0])).find((c) => c.startsWith("hl_theme=dark"));
    expect(written).toMatch(/path=\//);
    expect(written).toMatch(/max-age=31536000/);
    expect(written).toMatch(/SameSite=Lax/);
    setter.mockRestore();

    view.unmount();
    document.documentElement.className = "";
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );
    await waitFor(() => expect(isDark()).toBe(true));
    expect(screen.getByRole("button", { name: `${id.theme.label}: ${id.theme.dark}` })).toBeInTheDocument();
  });

  it("TC-THM-03 Light beats a dark OS", async () => {
    mockOS(true);
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );
    await waitFor(() => expect(isDark()).toBe(true));
    await user.click(screen.getByRole("button", { name: new RegExp(id.theme.label) }));
    await user.click(await screen.findByRole("menuitemradio", { name: id.theme.light }));
    await waitFor(() => expect(isDark()).toBe(false));
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(document.cookie).toContain("hl_theme=light");
  });

  it("TC-THM-04 system follows OS changes, fixed themes ignore them, and the listener is removed", async () => {
    const os = mockOS(false);
    const view = render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    await waitFor(() => expect(os.listeners.size).toBe(1));
    act(() => os.set(true));
    expect(isDark()).toBe(true);
    act(() => os.set(false));
    expect(isDark()).toBe(false);
    view.unmount();
    expect(os.listeners.size).toBe(0);

    document.cookie = "hl_theme=light; path=/";
    const os2 = mockOS(false);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    await waitFor(() => expect(screen.getByTestId("theme")).toHaveTextContent("light"));
    expect(os2.listeners.size).toBe(0);
    act(() => os2.set(true));
    expect(isDark()).toBe(false);
  });

  it("works when matchMedia is missing", async () => {
    // @ts-expect-error test stub
    window.matchMedia = undefined;
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    await waitFor(() => expect(screen.getByTestId("theme")).toHaveTextContent("system"));
    expect(isDark()).toBe(false);
  });
});

describe("ThemeToggle", () => {
  it("TC-THM-07 has a name, three radio items, a checked current one, Escape and focus return", async () => {
    mockOS(false);
    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );
    const trigger = screen.getByRole("button", { name: `${id.theme.label}: ${id.theme.system}` });
    trigger.focus();
    await user.keyboard("{Enter}");
    const items = await screen.findAllByRole("menuitemradio");
    expect(items.map((i) => i.textContent)).toEqual([id.theme.light, id.theme.dark, id.theme.system]);
    expect(screen.getByRole("menuitemradio", { name: id.theme.system })).toBeChecked();
    expect(trigger.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
