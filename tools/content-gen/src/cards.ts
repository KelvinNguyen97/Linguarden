/** Loads prompt card files from prompts/ for the shared renderer in @linguarden/content. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CardSource } from "@linguarden/content";

export function fileCards(promptsDir: string): CardSource {
  // throws for a missing file; renderPrompt falls back from "<exam>/_common" to "common"
  return (key) => readFileSync(key === "common" ? join(promptsDir, "common", "question-set.md") : join(promptsDir, "exams", `${key}.md`), "utf8");
}
