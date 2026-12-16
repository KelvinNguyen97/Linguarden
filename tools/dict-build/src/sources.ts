/** Where each language's pack comes from, and the credit its licence asks for (shown in the app). */
export interface SourceInfo {
  name: string;
  /** Language name as kaikki.org spells it (English-edition extracts). */
  kaikki?: string;
  source: string;
  license: string;
  attribution: string;
  romanization?: boolean;
}

const WIKT = (name: string, kaikki: string, romanization = false): SourceInfo => ({
  name: `${name} dictionary (Wiktionary)`,
  kaikki,
  source: "https://kaikki.org/dictionary/",
  license: "CC BY-SA 4.0",
  attribution: `${name} entries from English Wiktionary (wiktionary.org) by its contributors, extracted by wiktextract / kaikki.org (Tatu Ylonen). Licensed CC BY-SA 4.0 and GFDL.`,
  romanization,
});

export const SOURCES: Record<string, SourceInfo> = {
  ja: {
    name: "Japanese dictionary (JMdict, KANJIDIC2, KanjiVG)",
    source: "https://www.edrdg.org/",
    license: "CC BY-SA 4.0 / CC BY-SA 3.0",
    attribution:
      "JMdict and KANJIDIC2 are the property of the Electronic Dictionary Research and Development Group (EDRDG), used under the CC BY-SA 4.0 licence; JSON conversion by jmdict-simplified. Stroke order from KanjiVG © Ulrich Apel, CC BY-SA 3.0.",
  },
  zh: {
    name: "Chinese dictionary (CC-CEDICT, Make Me a Hanzi)",
    source: "https://www.mdbg.net/chinese/dictionary?page=cc-cedict",
    license: "CC BY-SA 4.0 / LGPL / Arphic Public License",
    attribution:
      "CC-CEDICT © MDBG and contributors, CC BY-SA 4.0. Character data and stroke order from Make Me a Hanzi (Shaunak Kishore), dictionary data under the LGPL and stroke graphics derived from Arphic fonts under the Arphic Public License.",
  },
  en: {
    name: "English dictionary (WordNet 3.1)",
    source: "https://wordnet.princeton.edu/",
    license: "WordNet 3.1 License",
    attribution: "WordNet 3.1 © 2011 Princeton University. All rights reserved. Used under the WordNet License.",
  },
  ko: WIKT("Korean", "Korean", true),
  es: WIKT("Spanish", "Spanish"),
  fr: WIKT("French", "French"),
  de: WIKT("German", "German"),
  it: WIKT("Italian", "Italian"),
  pt: WIKT("Portuguese", "Portuguese"),
  ru: WIKT("Russian", "Russian", true),
  vi: WIKT("Vietnamese", "Vietnamese"),
  id: WIKT("Indonesian", "Indonesian"),
  th: WIKT("Thai", "Thai", true),
  ar: WIKT("Arabic", "Arabic", true),
  hi: WIKT("Hindi", "Hindi", true),
};
