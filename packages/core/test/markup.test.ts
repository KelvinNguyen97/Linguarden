import { describe, expect, it } from "vitest";
import { japaneseRatio, kanjiIn, parseMarkup, plainText, spokenText, textWithoutRuby, underlinedTarget } from "../src";

describe("markup", () => {
  const src = "毎朝{七時|しちじ}に〔起きます〕。";
  it("parses ruby and underline", () => {
    expect(parseMarkup(src)).toEqual([
      { kind: "text", text: "毎朝" },
      { kind: "ruby", base: "七時", reading: "しちじ" },
      { kind: "text", text: "に" },
      { kind: "underline", children: [{ kind: "text", text: "起きます" }] },
      { kind: "text", text: "。" },
    ]);
  });
  it("produces plain, spoken and ruby-free text", () => {
    expect(plainText(src)).toBe("毎朝七時に起きます。");
    expect(spokenText(src)).toBe("毎朝しちじに起きます。");
    expect(kanjiIn(textWithoutRuby(src))).toEqual(["毎", "朝", "起"]);
    expect(underlinedTarget(src)).toBe("起きます");
  });
  it("parses blanks and stars", () => {
    expect(parseMarkup("学校（　）行きます [2] ★").map((s) => s.kind)).toEqual(["text", "blank", "text", "numbered-blank", "text", "star"]);
  });
  it("measures Japanese text", () => {
    expect(japaneseRatio("きのうは ひまでした。")).toBe(1);
    expect(japaneseRatio("Hello world")).toBe(0);
  });
});
