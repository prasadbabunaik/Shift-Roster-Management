import { describe, expect, it } from "vitest";
import { rankCandidates, type CandidateStats } from "@/lib/ranking";

const c = (name: string, dutyCount: number, last: string | null, dept = "D1"): CandidateStats => ({
  id: name, empCode: name, name, departmentId: dept, dutyCount, lastDutyAt: last ? new Date(last) : null,
});

describe("rankCandidates", () => {
  it("reproduces the specification's illustrative example (A5 B2 C0 D3 E1 → C E B D A)", () => {
    const ranked = rankCandidates(
      [c("A", 5, "2027-03-01"), c("B", 2, "2027-02-01"), c("C", 0, null), c("D", 3, "2027-01-20"), c("E", 1, "2027-02-10")],
      ["LEAST_DUTIES", "EARLIEST_LAST_DUTY"],
    );
    expect(ranked.map((r) => r.name)).toEqual(["C", "E", "B", "D", "A"]);
  });

  it("breaks equal counts by earliest last duty, then employee code", () => {
    const ranked = rankCandidates(
      [c("X", 2, "2027-02-10"), c("Y", 2, "2027-01-05"), c("Z", 2, "2027-01-05"), c("W", 0, null), c("V", 0, null)],
      ["LEAST_DUTIES", "EARLIEST_LAST_DUTY"],
    );
    expect(ranked.map((r) => r.name)).toEqual(["V", "W", "Y", "Z", "X"]);
  });

  it("honours a configurable same-department preference", () => {
    const ranked = rankCandidates([c("P", 0, null, "OTHER"), c("Q", 1, "2027-01-01", "MINE")], ["SAME_DEPARTMENT_FIRST", "LEAST_DUTIES"], {
      requesterDepartmentId: "MINE",
    });
    expect(ranked.map((r) => r.name)).toEqual(["Q", "P"]);
  });
});
