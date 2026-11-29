/** Prompt cards bundled into the app, and a small sample bank made from the cards' example questions. */
import { cardExample, setId, type CardSource, type StoredSet } from "@linguarden/content";
import { QuestionSet } from "@linguarden/core";

const files = import.meta.glob("../../../../prompts/**/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

const byKey = new Map<string, string>();
for (const [path, text] of Object.entries(files)) {
  const m = /prompts\/(?:common\/(question-set)|exams\/(.+))\.md$/.exec(path);
  if (m) byKey.set(m[1] ? "common" : m[2]!, text);
}

export const cards: CardSource = (key) => {
  const text = byKey.get(key);
  if (!text) throw new Error(`missing prompt card ${key}`);
  return text;
};

/** The examples in the prompt cards, offered as a "Sample" pack so the app works before any pack is installed. */
export function sampleSets(): StoredSet[] {
  const out: StoredSet[] = [];
  for (const [key, text] of byKey) {
    if (key === "common" || key.endsWith("/_common")) continue;
    const parsed = QuestionSet.safeParse(cardExample(text));
    if (!parsed.success) continue;
    const set = parsed.data;
    out.push({ ...set, id: `sample-${setId(set)}`, meta: { model: "hand-written", solver: "-", promptVersion: "sample", createdAt: "2026-11-29T00:00:00Z", warnings: [] } });
  }
  return out;
}
