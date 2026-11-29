/** Language data used by the checks: allowed kanji per level and a word → readings dictionary. */
export interface LevelData {
  /** Kanji a learner at `level` is expected to know (cumulative: N4 includes N5). */
  allowedKanji(level: string): Set<string> | null;
  /** Words for the level (cumulative), if a list is available. */
  vocab(level: string): string[] | null;
  /** Known readings of a written word, or null if the dictionary isn't loaded. */
  readings(word: string): string[] | null;
}

const ORDER = ["N5", "N4", "N3", "N2", "N1"];

export function makeLevelData(raw: {
  kanji?: Record<string, string[]>;
  readings?: Record<string, string[]>;
  vocab?: Record<string, string[]>;
}): LevelData {
  const cumulative = (src: Record<string, string[]> | undefined, level: string): string[] | null => {
    if (!src) return null;
    const idx = ORDER.indexOf(level);
    if (idx < 0) return null;
    const chain = ORDER.slice(0, idx + 1);
    // a missing level list means "unknown", not "no kanji allowed"
    if (chain.some((l) => !(l in src))) return null;
    return chain.flatMap((l) => src[l]!);
  };
  return {
    allowedKanji: (level) => {
      const list = cumulative(raw.kanji, level);
      return list ? new Set(list) : null;
    },
    vocab: (level) => cumulative(raw.vocab, level),
    readings: (word) => (raw.readings ? (raw.readings[word] ?? []) : null),
  };
}
