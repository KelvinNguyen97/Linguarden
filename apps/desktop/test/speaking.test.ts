import { describe, expect, it } from "vitest";
import { align, readingSeg, score, segmentPlain, segmentTarget, sentences, surfaceReading } from "../src/lib/speaking";

const marks = (r: ReturnType<typeof score>["target"]) => r.filter((x) => x.mark !== "none").map((x) => `${x.text}:${x.mark}`).join(" ");

describe("speaking score", () => {
  it("aligns units", () => {
    expect(align(["a", "b", "c"], ["a", "c"])).toEqual({ a: [true, false, true], b: [true, true] });
    expect(align([], ["x"]).b).toEqual([false]);
  });

  it("scores words for spaced languages, ignoring case and punctuation", () => {
    const r = score(segmentPlain("es", "Ayer hablé con María."), segmentPlain("es", "ayer hable con maría"));
    expect(r.score).toBe(75);
    expect(marks(r.target)).toBe("Ayer:ok hablé:miss con:ok María:ok");
    expect(r.heard.find((h) => h.text === "hable")?.mark).toBe("miss");
    expect(score(segmentPlain("en", "I'm fine"), segmentPlain("en", "I’m fine.")).score).toBe(100);
  });

  it("extra words lower the score", () => {
    expect(score(segmentPlain("en", "good morning"), segmentPlain("en", "good good morning everyone")).score).toBe(50);
  });

  it("scores characters for Chinese, Korean and Thai", () => {
    expect(score(segmentPlain("zh", "我们学习中文。"), segmentPlain("zh", "我们学习中文")).score).toBe(100);
    const r = score(segmentPlain("zh", "我是老师"), segmentPlain("zh", "我是老四"));
    expect(marks(r.target)).toBe("我:ok 是:ok 老:ok 师:miss");
    // Korean spacing doesn't matter
    expect(score(segmentPlain("ko", "학교에서 공부했어요"), segmentPlain("ko", "학교에서공부했어요")).score).toBe(100);
    // a Thai tone mark stays with its letter
    expect(segmentPlain("th", "ไม่").map((s) => s.text)).toEqual(["ไ", "ม่"]);
    expect(score(segmentPlain("th", "ไม่"), segmentPlain("th", "ไม")).score).toBe(50);
  });

  it("works out readings of inflected Japanese", () => {
    expect(surfaceReading("食べなかった", "食べる", "たべる")).toBe("たべなかった");
    expect(surfaceReading("気に入って", "気に入る", "きにいる")).toBe("きにいって");
    expect(surfaceReading("コーヒー", "珈琲", "コーヒー")).toBe("こーひー");
    expect(surfaceReading("勉強", "勉強", "べんきょう")).toBe("べんきょう");
    expect(surfaceReading("東京", "東京", null)).toBeNull();
    // spelled differently from the head
    expect(surfaceReading("気にいって", "気に入る", "きにいる")).toBe("きにいって");
    expect(surfaceReading("お茶", "御茶", "おちゃ")).toBe("おちゃ");
    expect(surfaceReading("取り扱った", "取扱う", "とりあつかう")).toBe("とりあつかった");
  });

  it("compares Japanese by reading, using furigana", async () => {
    const target = await segmentTarget("ja", "{毎朝|まいあさ}コーヒーを飲みます。");
    expect(target[0]).toEqual({ text: "毎朝", units: ["ま", "い", "あ", "さ"] });
    // heard in kana: same reading, full marks for the word with furigana
    const r = score(target, segmentPlain("ja", "まいあさコーヒーを飲みます"));
    expect(r.score).toBe(100);
    expect(r.target[0]!.mark).toBe("ok");
  });

  it("dictionary readings make kanji and kana spellings equal", () => {
    // what the dictionary splitter returns for each side
    const target = [readingSeg("気に入って", "きにいって"), readingSeg("います", "います")];
    const heard = [readingSeg("気にいって", "きにいって"), readingSeg("います", "います")];
    expect(score(target, heard).score).toBe(100);
  });

  it("splits text into sentences", () => {
    expect(sentences("今日は晴れです。明日は雨！\nOK")).toEqual(["今日は晴れです。", "明日は雨！", "OK"]);
    expect(sentences("Hello there. How are you?")).toEqual(["Hello there.", "How are you?"]);
  });
});
