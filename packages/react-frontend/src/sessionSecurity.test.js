import { beforeEach, expect, it } from "vitest";
import {
  clearSessionDeadline,
  getSessionDeadline,
  SESSION_LIFETIME_MS,
} from "./sessionSecurity";
import { validateNewPassword } from "./passwordPolicy";

beforeEach(() => sessionStorage.clear());
it("keeps the same one-hour deadline across reloads and refreshes", () => {
  expect(getSessionDeadline(sessionStorage, "user", 1000)).toBe(
    1000 + SESSION_LIFETIME_MS,
  );
  expect(getSessionDeadline(sessionStorage, "user", 5000)).toBe(
    1000 + SESSION_LIFETIME_MS,
  );
  clearSessionDeadline(sessionStorage);
  expect(getSessionDeadline(sessionStorage, "user", 5000)).toBe(
    5000 + SESSION_LIFETIME_MS,
  );
});
it("does not reuse another account's deadline", () => {
  getSessionDeadline(sessionStorage, "first", 1000);
  expect(getSessionDeadline(sessionStorage, "second", 5000)).toBe(
    5000 + SESSION_LIFETIME_MS,
  );
});
it("enforces the minimum for new passwords without changing sign-in rules", () => {
  expect(validateNewPassword("short")).toMatch(/12/);
  expect(validateNewPassword("a secure passphrase")).toBe("");
});
