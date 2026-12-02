import { describe, expect, it } from "vitest";
import { checkCoverage, rotationCode, suggestedOffsets } from "@/lib/rotation";
import { addDays, dateOnly } from "@/lib/time";

const P = ["M", "M", "E", "E", "N", "N", "OFF", "OFF"];
const anchor = dateOnly("2026-01-05");

describe("rotation", () => {
  it("follows 2 mornings, 2 evenings, 2 nights, 2 offs", () => {
    const seq = Array.from({ length: 10 }, (_, i) => rotationCode(P, anchor, 0, addDays(anchor, i)));
    expect(seq).toEqual(["M", "M", "E", "E", "N", "N", "OFF", "OFF", "M", "M"]);
  });

  it("works for dates before the anchor", () => {
    expect(rotationCode(P, anchor, 0, addDays(anchor, -1))).toBe("OFF");
    expect(rotationCode(P, anchor, 0, addDays(anchor, -8))).toBe("M");
  });

  it("4 teams offset 0/2/4/6 cover every shift exactly once every day", () => {
    const offsets = suggestedOffsets(8, 4);
    expect(offsets).toEqual([0, 2, 4, 6]);
    expect(checkCoverage(P, offsets.map((o, i) => ({ name: `T${i}`, offsetDays: o })), ["M", "E", "N"])).toEqual([]);
  });

  it("flags gaps and double coverage for bad configurations", () => {
    const three = checkCoverage(P, [0, 2, 4].map((o, i) => ({ name: `T${i}`, offsetDays: o })), ["M", "E", "N"]);
    expect(three.some((p) => p.includes("no team"))).toBe(true);
    const clash = checkCoverage(P, [0, 0, 4, 6].map((o, i) => ({ name: `T${i}`, offsetDays: o })), ["M", "E", "N"]);
    expect(clash.some((p) => p.includes("both on"))).toBe(true);
  });
});
