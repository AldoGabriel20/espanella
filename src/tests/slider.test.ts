// @vitest-environment node
import { describe, it, expect } from "vitest";
import { initialSlider, isAutoplaying, sliderReducer, type SliderAction, type SliderState } from "@/features/shop/slider";

const run = (s: SliderState, ...actions: SliderAction[]) => actions.reduce(sliderReducer, s);

describe("slider reducer (TC-SLD-07)", () => {
  it("moves next and previous with wrap", () => {
    const s = initialSlider(3);
    expect(run(s, { type: "next" }).index).toBe(1);
    expect(run(s, { type: "next" }, { type: "next" }, { type: "next" }).index).toBe(0);
    expect(run(s, { type: "prev" }).index).toBe(2);
    expect(run(s, { type: "goto", index: 2 }).index).toBe(2);
    expect(run(s, { type: "goto", index: 7 }).index).toBe(1);
    expect(run(s, { type: "goto", index: -1 }).index).toBe(2);
  });

  it("keeps the index in range when the count changes", () => {
    const s = run(initialSlider(3), { type: "goto", index: 2 });
    expect(run(s, { type: "count", count: 1 }).index).toBe(0);
    expect(run(s, { type: "count", count: 0 }).index).toBe(0);
    expect(run(s, { type: "count", count: 5 }).index).toBe(2);
  });

  it("autoplays only with 2 or more slides and no holds", () => {
    expect(isAutoplaying(initialSlider(1))).toBe(false);
    expect(isAutoplaying(initialSlider(0))).toBe(false);
    const s = initialSlider(3);
    expect(isAutoplaying(s)).toBe(true);
    expect(isAutoplaying(run(s, { type: "hover", on: true }))).toBe(false);
    expect(isAutoplaying(run(s, { type: "hover", on: true }, { type: "hover", on: false }))).toBe(true);
    expect(isAutoplaying(run(s, { type: "focus", on: true }))).toBe(false);
    expect(isAutoplaying(run(s, { type: "touch", on: true }))).toBe(false);
    expect(isAutoplaying(run(s, { type: "toggle" }))).toBe(false);
  });

  it("a user pause stays after hover ends", () => {
    const s = run(initialSlider(3), { type: "toggle" }, { type: "hover", on: true }, { type: "hover", on: false });
    expect(s.playing).toBe(false);
    expect(isAutoplaying(s)).toBe(false);
    expect(isAutoplaying(run(s, { type: "toggle" }))).toBe(true);
  });

  it("reduced motion turns autoplay off and does not restart it by itself", () => {
    const s = run(initialSlider(3), { type: "reduced", on: true });
    expect(s.playing).toBe(false);
    expect(isAutoplaying(s)).toBe(false);
    const back = run(s, { type: "reduced", on: false });
    expect(back.playing).toBe(false);
    expect(isAutoplaying(run(back, { type: "toggle" }))).toBe(true);
  });

  it("does not change its input", () => {
    const s = initialSlider(3);
    const copy = { ...s };
    run(s, { type: "next" }, { type: "toggle" }, { type: "hover", on: true });
    expect(s).toEqual(copy);
  });
});
