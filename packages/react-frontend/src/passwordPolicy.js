export const MIN_PASSWORD_LENGTH = 12;
export const PASSWORD_REQUIREMENT =
  "Use at least 12 characters for your password.";

export function validateNewPassword(password) {
  return typeof password === "string" &&
    Array.from(password).length >= MIN_PASSWORD_LENGTH
    ? ""
    : PASSWORD_REQUIREMENT;
}
