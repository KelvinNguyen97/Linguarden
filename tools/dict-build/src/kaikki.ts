/**
 * Every other language: Wiktionary entries as extracted by wiktextract (kaikki.org), English edition,
 * so meanings are in English. Inflected forms from the conjugation/declension tables are added as
 * look-up terms. Wiktionary text is CC BY-SA 4.0 (and GFDL).
 */
import type { PackWriter, Sense } from "./pack.ts";

interface KaikkiSense { glosses?: string[]; raw_glosses?: string[]; tags?: string[]; form_of?: { word: string }[]; alt_of?: { word: string }[]; examples?: { text?: string; english?: string; translation?: string }[] }
interface KaikkiEntry { word: string; pos: string; lang_code?: string; senses?: KaikkiSense[]; forms?: { form: string; tags?: string[] }[]; sounds?: { ipa?: string }[]; head_templates?: { expansion?: string }[] }

const SKIP_POS = new Set(["name", "proper noun", "character", "symbol", "romanization", "punct"]);
const SKIP_FORM_TAGS = new Set(["table-tags", "inflection-template", "class", "romanization", "error-unrecognized-form"]);
const SKIP_SENSE_TAGS = new Set(["obsolete", "archaic", "rare"]);

export interface KaikkiOptions {
  /** Keep the romanization (e.g. Korean, Russian, Thai, Hindi) as the reading. */
  romanization?: boolean;
}

export function importKaikkiEntry(w: PackWriter, e: KaikkiEntry, opts: KaikkiOptions = {}): boolean {
  if (!e.word || SKIP_POS.has(e.pos) || !e.senses?.length) return false;
  const senses: Sense[] = [];
  let rare = 0;
  for (const s of e.senses) {
    const gloss = s.glosses ?? s.raw_glosses;
    if (!gloss?.length) continue;
    const tags = s.tags ?? [];
    if (tags.some((t) => SKIP_SENSE_TAGS.has(t))) rare++;
    const formOf = s.form_of?.[0]?.word ?? s.alt_of?.[0]?.word;
    const ex = s.examples?.find((x) => x.text && x.text.length < 140);
    const note = [tags.filter((t) => !["form-of", "alt-of"].includes(t)).slice(0, 4).join(", "), ex?.text && `“${ex.text}”${ex.english || ex.translation ? ` — ${ex.english ?? ex.translation}` : ""}`].filter(Boolean).join(" · ");
    senses.push({ pos: [e.pos], gloss: [gloss[gloss.length - 1]!], ...(note ? { note } : {}), ...(formOf ? { formOf } : {}) });
    if (senses.length >= 10) break;
  }
  if (!senses.length) return false;
  const roman = opts.romanization ? e.forms?.find((f) => f.tags?.includes("romanization"))?.form : undefined;
  const ipa = e.sounds?.find((s) => s.ipa)?.ipa;
  const terms = [e.word];
  for (const f of e.forms ?? []) {
    if (!f.form || f.form === "-" || f.form.length > 40 || f.tags?.some((t) => SKIP_FORM_TAGS.has(t))) continue;
    terms.push(f.form);
  }
  const onlyForms = senses.every((s) => s.formOf);
  w.entry(e.word, roman ?? ipa ?? null, senses, rare === senses.length ? 3 : onlyForms ? 3 : 2, terms);
  return true;
}
