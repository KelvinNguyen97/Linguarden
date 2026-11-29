import { describe, expect, it } from "vitest";
import { createScheduler, formatInterval, gardenStage } from "../src";

describe("FSRS scheduler", () => {
  const s = createScheduler();
  const now = new Date("2026-12-01T09:00:00Z");

  it("orders the four grade previews from shortest to longest", () => {
    const p = s.preview(s.newCard(now), now);
    expect(p.again.getTime()).toBeLessThanOrEqual(p.hard.getTime());
    expect(p.hard.getTime()).toBeLessThanOrEqual(p.good.getTime());
    expect(p.good.getTime()).toBeLessThanOrEqual(p.easy.getTime());
  });

  it("grows a card from seed towards bloom with good reviews", () => {
    let card = s.newCard(now);
    expect(gardenStage(card)).toBe("seed");
    let t = now;
    for (let i = 0; i < 8; i++) {
      card = s.review(card, "good", t);
      t = card.due;
    }
    expect(gardenStage(card)).toBe("bloom");
  });

  it("formats intervals", () => {
    expect(formatInterval(now, new Date(now.getTime() + 60_000))).toBe("1 min");
    expect(formatInterval(now, new Date(now.getTime() + 4 * 86_400_000))).toBe("4 days");
  });
});
