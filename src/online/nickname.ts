// Long words are unambiguous anywhere in a name. Short ones hide in ordinary words (Klasik, Badminton,
// Nazik), so they only count as a whole word or, where endings are common, at the start of one.
const BLOCKED_ANYWHERE = ['moderator', 'hitler', 'fuck', 'shit', 'orospu'];
const BLOCKED_WORD = /(?<![\p{L}\p{N}])(?:admin|siktir|siker|sikik|sikiş|sikim|(?:sik|piç|nazi)(?!\p{L}))/u;
const NAME_RE = /^[\p{L}\p{N} _#-]{3,16}$/u;

/** Trim + validate. Returns the cleaned name, or null if invalid. */
export function validateName(raw: string): string | null {
  const name = raw.trim();
  if (!NAME_RE.test(name)) return null;
  // tr lowercases İ to i and I to ı; the plain pass covers names typed with a dotless capital (SIK, ADMIN)
  const forms = [name.toLocaleLowerCase('tr'), name.replace(/İ/g, 'i').toLowerCase()];
  if (forms.some((f) => BLOCKED_WORD.test(f) || BLOCKED_ANYWHERE.some((w) => f.includes(w)))) return null;
  return name;
}

// All tokens <= 7 chars so `${token}#${4-digit}` is always <= 16 and valid.
const TOKENS = ['Zıpzıp', 'Hoppa', 'Kanguru', 'Kurbağa', 'Tavşan', 'Çekirge', 'Sincap', 'Yıldız', 'Bulut', 'Fıldır', 'Pıtır', 'Takla'];

/** Deterministic playful name given a [0,1) generator, e.g. "Kanguru#4821". */
export function suggestName(rnd: () => number): string {
  const token = TOKENS[Math.floor(rnd() * TOKENS.length)]!;
  const num = 1000 + Math.floor(rnd() * 9000);
  return `${token}#${num}`;
}
