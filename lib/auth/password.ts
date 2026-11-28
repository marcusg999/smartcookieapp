/**
 * Password rules (CLAUDE.md §5.7): at least 12 characters; leaked passwords
 * rejected (server-side HIBP check in `pwned.ts`, plus Supabase's own check
 * when enabled on the hosted project). The strength score drives the meter.
 */
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 128;

const COMMON = [
  "password",
  "123456",
  "qwerty",
  "letmein",
  "welcome",
  "iloveyou",
  "admin",
  "monkey",
  "dragon",
  "football",
  "baseball",
  "smartcookie",
  "cookie",
];

export type PasswordHint = "length" | "common" | "sequence" | "mix";
/** `label`/`hints` are English fallbacks; the UI shows CMS wording for `score` and `codes`. */
export type PasswordStrength = { score: 0 | 1 | 2 | 3 | 4; label: string; hints: string[]; codes: PasswordHint[] };

export function passwordStrength(password: string): PasswordStrength {
  const hints: string[] = [];
  const codes: PasswordHint[] = [];
  if (password.length < MIN_PASSWORD_LENGTH) {
    hints.push(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    codes.push("length");
  }

  const lower = password.toLowerCase();
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  const uniqueRatio = password.length ? new Set(password).size / password.length : 0;
  const hasCommon = COMMON.some((word) => lower.includes(word));
  const hasSequence = /(012|123|234|345|456|567|678|789|abc|bcd|cde|qwe|wer|asd)/i.test(password);
  const hasRepeat = /(.)\1{2,}/.test(password);

  let points = 0;
  if (password.length >= MIN_PASSWORD_LENGTH) points++;
  if (password.length >= 16) points++;
  if (password.length >= 20) points++;
  if (classes >= 3) points++;
  if (uniqueRatio < 0.5) points--;
  if (hasCommon) {
    points -= 2;
    hints.push("Avoid common words like “password”.");
    codes.push("common");
  }
  if (hasSequence || hasRepeat) {
    points--;
    hints.push("Avoid sequences and repeated characters.");
    codes.push("sequence");
  }
  if (classes < 3 && password.length < 16) {
    hints.push("Mix letters, numbers and symbols, or use a longer passphrase.");
    codes.push("mix");
  }

  if (password.length < MIN_PASSWORD_LENGTH) points = Math.min(points, 1);
  const score = Math.max(0, Math.min(4, points)) as PasswordStrength["score"];
  const label = ["Too weak", "Weak", "Fair", "Strong", "Very strong"][score]!;
  return { score, label, hints, codes };
}
