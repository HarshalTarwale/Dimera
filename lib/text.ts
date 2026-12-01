/**
 * Tidies text someone typed or pasted. Removes invisible control characters
 * (Postgres refuses NUL outright) and repairs half-emoji, which break both the
 * database and email. Keeps tabs and line breaks.
 */
export const cleanText = (value: string) =>
  value
    .toWellFormed()
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();

/** Shortens text by whole characters, so an emoji is never cut in half. */
export const shorten = (value: string, max: number) =>
  Array.from(value).slice(0, max).join("");
