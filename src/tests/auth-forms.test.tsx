import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const push = vi.fn();
const refresh = vi.fn();
let search = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh }),
  useSearchParams: () => search,
}));

import { LoginForm } from "@/components/auth/LoginForm";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { id } from "@/content/id";

const PASS = "placeholder-pass-1234";
const NEW_PASS = "new-placeholder-5678";

function json(body: unknown, status = 200) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const loginAs = (role: string) =>
  json({ data: { user: { id: "u1", email: "ayu@example.com", full_name: "Ayu", role } } });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  push.mockReset();
  refresh.mockReset();
  search = new URLSearchParams();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("LoginForm", () => {
  it("TC-UI-01 shows Indonesian field errors on an empty submit", async () => {
    render(<LoginForm />);
    await userEvent.click(screen.getByRole("button", { name: id.auth.login.submit }));
    expect(await screen.findByText(id.auth.errors.emailRequired)).toBeInTheDocument();
    expect(screen.getByText(id.auth.errors.passwordRequired)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("TC-UI-01 shows one generic message for a wrong password", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "unauthenticated", message: "x", request_id: "r1" } }, 401));
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText(id.auth.email), "ayu@example.com");
    await userEvent.type(screen.getByLabelText(id.auth.password), "wrong-pass-123456");
    await userEvent.click(screen.getByRole("button", { name: id.auth.login.submit }));
    expect(await screen.findByText(id.auth.login.badCredentials)).toBeInTheDocument();
    expect(screen.getByText("r1")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it.each([
    ["buyer", "/dashboard"],
    ["admin", "/admin"],
    ["super", "/admin"],
    ["super_admin", "/admin"],
  ])("TC-UI-01 sends a %s to %s", async (role, to) => {
    fetchMock.mockResolvedValue(loginAs(role));
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText(id.auth.email), "ayu@example.com");
    await userEvent.type(screen.getByLabelText(id.auth.password), PASS);
    await userEvent.click(screen.getByRole("button", { name: id.auth.login.submit }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(to));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: "ayu@example.com", password: PASS });
  });

  it("TC-UI-01 toggles the password field with a labelled button", async () => {
    render(<LoginForm />);
    const field = screen.getByLabelText(id.auth.password);
    expect(field).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: id.auth.showPassword }));
    expect(field).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: id.auth.hidePassword })).toHaveAttribute("aria-pressed", "true");
  });

  it("TC-UI-01 disables the button while sending", async () => {
    let release!: (r: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (release = r)));
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText(id.auth.email), "ayu@example.com");
    await userEvent.type(screen.getByLabelText(id.auth.password), PASS);
    await userEvent.click(screen.getByRole("button", { name: id.auth.login.submit }));
    expect(await screen.findByRole("button", { name: id.auth.login.submitting })).toBeDisabled();
    release(loginAs("buyer"));
    await waitFor(() => expect(push).toHaveBeenCalled());
  });

  it.each([
    ["/account/security", "/account/security"],
    ["//evil.example", "/dashboard"],
    ["https://evil.example", "/dashboard"],
    ["/\\evil.example", "/dashboard"],
  ])("TC-UI-02 treats next=%s as %s", async (next, to) => {
    search = new URLSearchParams({ next });
    fetchMock.mockResolvedValue(loginAs("buyer"));
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText(id.auth.email), "ayu@example.com");
    await userEvent.type(screen.getByLabelText(id.auth.password), PASS);
    await userEvent.click(screen.getByRole("button", { name: id.auth.login.submit }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(to));
  });

  it("shows the rate limit message on 429", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "rate_limited" } }, 429));
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText(id.auth.email), "ayu@example.com");
    await userEvent.type(screen.getByLabelText(id.auth.password), PASS);
    await userEvent.click(screen.getByRole("button", { name: id.auth.login.submit }));
    expect(await screen.findByText(id.auth.errors.rateLimited)).toBeInTheDocument();
  });

  it("shows a message after a reset", () => {
    search = new URLSearchParams({ reset: "success" });
    render(<LoginForm />);
    expect(screen.getByText(id.auth.login.resetSuccess)).toBeInTheDocument();
  });
});

describe("RegisterForm", () => {
  async function fill(password: string) {
    await userEvent.type(screen.getByLabelText(id.auth.fullName), "Ayu Lestari");
    await userEvent.type(screen.getByLabelText(id.auth.email), "ayu@example.com");
    await userEvent.type(screen.getByLabelText(new RegExp(id.auth.password)), password);
  }

  it("TC-UI-03 updates the rules checklist as you type and blocks a short password", async () => {
    render(<RegisterForm />);
    const list = screen.getByRole("list", { name: id.auth.rules.title });
    await userEvent.type(screen.getByLabelText(id.auth.password), "123456789");
    expect(list.children[0].className).toMatch(/muted/);
    await userEvent.type(screen.getByLabelText(id.auth.password), "0");
    expect(list.children[0].className).toMatch(/forest/);

    await userEvent.clear(screen.getByLabelText(id.auth.password));
    await fill("short");
    await userEvent.click(screen.getByRole("button", { name: id.auth.register.submit }));
    expect(await screen.findByText(id.auth.errors.passwordTooShort)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("TC-UI-03 rejects a password over 72 bytes", async () => {
    render(<RegisterForm />);
    await fill("a".repeat(73));
    await userEvent.click(screen.getByRole("button", { name: id.auth.register.submit }));
    expect(await screen.findByText(id.auth.errors.passwordTooLong)).toBeInTheDocument();
  });

  it("TC-UI-03 shows a taken email on 409", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "conflict" } }, 409));
    render(<RegisterForm />);
    await fill(PASS);
    await userEvent.click(screen.getByRole("button", { name: id.auth.register.submit }));
    expect(await screen.findByText(id.auth.register.emailTaken)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("TC-UI-03 signs in after a 201 and sends no empty phone", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ data: { id: "u1", email: "ayu@example.com", full_name: "Ayu Lestari", role: "buyer" } }, 201))
      .mockResolvedValueOnce(loginAs("buyer"));
    render(<RegisterForm />);
    await fill(PASS);
    await userEvent.click(screen.getByRole("button", { name: id.auth.register.submit }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard"));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/register");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      full_name: "Ayu Lestari",
      email: "ayu@example.com",
      password: PASS,
    });
    expect(fetchMock.mock.calls[1][0]).toBe("/api/auth/login");
  });

  it("goes to /login when the sign-in after register fails", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ data: {} }, 201))
      .mockResolvedValueOnce(json({ error: { code: "unauthenticated" } }, 401));
    render(<RegisterForm />);
    await fill(PASS);
    await userEvent.click(screen.getByRole("button", { name: id.auth.register.submit }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
  });
});

describe("ForgotPasswordForm", () => {
  it("TC-UI-04 shows the same message for any accepted answer", async () => {
    fetchMock.mockResolvedValue(json({ data: { accepted: true } }, 202));
    render(<ForgotPasswordForm />);
    await userEvent.type(screen.getByLabelText(id.auth.email), "nobody@example.com");
    await userEvent.click(screen.getByRole("button", { name: id.auth.forgot.submit }));
    expect(await screen.findByText(id.auth.forgot.sent)).toBeInTheDocument();
  });

  it("TC-UI-04 shows a retry message on a network error", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    render(<ForgotPasswordForm />);
    await userEvent.type(screen.getByLabelText(id.auth.email), "ayu@example.com");
    await userEvent.click(screen.getByRole("button", { name: id.auth.forgot.submit }));
    expect(await screen.findByText(id.auth.errors.generic)).toBeInTheDocument();
  });
});

describe("ResetPasswordForm", () => {
  async function submit() {
    await userEvent.type(screen.getByLabelText(id.auth.newPassword), NEW_PASS);
    await userEvent.type(screen.getByLabelText(id.auth.confirmPassword), NEW_PASS);
    await userEvent.click(screen.getByRole("button", { name: id.auth.reset.submit }));
  }

  it("TC-UI-04 goes to login on success", async () => {
    search = new URLSearchParams({ token: "t-1" });
    fetchMock.mockResolvedValue(json({ data: {} }));
    render(<ResetPasswordForm />);
    await submit();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login?reset=success"));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ token: "t-1", new_password: NEW_PASS });
  });

  it("TC-UI-04 shows an invalid link message on 400", async () => {
    search = new URLSearchParams({ token: "t-1" });
    fetchMock.mockResolvedValue(json({ error: { code: "validation_failed" } }, 400));
    render(<ResetPasswordForm />);
    await submit();
    expect(await screen.findByText(id.auth.reset.invalidLink)).toBeInTheDocument();
  });

  it("TC-UI-04 shows the invalid link message without a call when the token is missing", async () => {
    render(<ResetPasswordForm />);
    await submit();
    expect(await screen.findByText(id.auth.reset.invalidLink)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("ChangePasswordForm", () => {
  async function fill(current: string, next: string, confirm: string) {
    await userEvent.type(screen.getByLabelText(id.security.currentPassword), current);
    await userEvent.type(screen.getByLabelText(id.auth.newPassword), next);
    await userEvent.type(screen.getByLabelText(id.auth.confirmPassword), confirm);
  }
  const submit = () => userEvent.click(screen.getByRole("button", { name: id.security.submit }));

  it("TC-SEC-02 sends only the two password fields and shows success", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    render(<ChangePasswordForm />);
    await fill(PASS, NEW_PASS, NEW_PASS);
    await submit();
    expect(await screen.findByText(id.security.success)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/change-password");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      current_password: PASS,
      new_password: NEW_PASS,
    });
    expect(screen.getByLabelText(id.security.currentPassword)).toHaveValue("");
    expect(push).not.toHaveBeenCalled();
  });

  it("TC-SEC-03 shows the error by the current password on 400", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "validation_failed" } }, 400));
    render(<ChangePasswordForm />);
    await fill("wrong-pass-123456", NEW_PASS, NEW_PASS);
    await submit();
    const msg = await screen.findByText(id.security.wrongCurrent);
    expect(msg.id).toBe("current_password-error");
    expect(screen.getByLabelText(id.security.currentPassword)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(id.security.currentPassword)).toHaveValue("");
  });

  it("TC-SEC-04 blocks a confirm mismatch without a request", async () => {
    render(<ChangePasswordForm />);
    await fill(PASS, NEW_PASS, "new-placeholder-5679");
    await submit();
    expect(await screen.findByText(id.auth.errors.confirmMismatch)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("TC-SEC-05 sends one request on a fast double click", async () => {
    let release!: (r: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((r) => (release = r)));
    render(<ChangePasswordForm />);
    await fill(PASS, NEW_PASS, NEW_PASS);
    const button = screen.getByRole("button", { name: id.security.submit });
    await userEvent.dblClick(button);
    await userEvent.click(button);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    release(new Response(null, { status: 204 }));
    await screen.findByText(id.security.success);
  });

  it("TC-SEC-05 shows the rate limit message on 429", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "rate_limited" } }, 429));
    render(<ChangePasswordForm />);
    await fill(PASS, NEW_PASS, NEW_PASS);
    await submit();
    expect(await screen.findByText(id.auth.errors.rateLimited)).toBeInTheDocument();
  });

  it("TC-SEC-06 rejects a new password equal to the current one", async () => {
    render(<ChangePasswordForm />);
    await fill(PASS, PASS, PASS);
    await submit();
    expect(await screen.findByText(id.security.sameAsCurrent)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("TC-SEC-06 updates the rules checklist live", async () => {
    render(<ChangePasswordForm />);
    const list = screen.getByRole("list", { name: id.auth.rules.title });
    await userEvent.type(screen.getByLabelText(id.auth.newPassword), "123456789");
    expect(list.children[0].className).toMatch(/muted/);
    await userEvent.type(screen.getByLabelText(id.auth.newPassword), "0");
    expect(list.children[0].className).toMatch(/forest/);
  });
});
