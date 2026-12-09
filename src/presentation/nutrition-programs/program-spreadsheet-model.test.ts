import { describe, expect, it } from "vitest";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import {
  buildProgramSpreadsheetModel,
  parseDosageSeriesPaste,
  parseSpreadsheetDosageDraft,
  parseWeekHeaderLabel,
  spreadsheetFertilizerColumnSx,
  spreadsheetWeekColumnWidthPx,
  suggestNextWeekLabel,
} from "./program-spreadsheet-model";
import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

describe("parseDosageSeriesPaste", () => {
  it("parses space-separated series", () => {
    const result = parseDosageSeriesPaste("2.5 5.2 7.0");
    expect(result).toEqual({ kind: "series", ok: true, quantities: [2.5, 5.2, 7.0] });
  });

  it("parses tab-separated series from spreadsheets", () => {
    const result = parseDosageSeriesPaste("2.5\t5.2");
    expect(result).toEqual({ kind: "series", ok: true, quantities: [2.5, 5.2] });
  });

  it("treats a single token as not a series", () => {
    expect(parseDosageSeriesPaste("2.5")).toEqual({ kind: "not-series" });
  });

  it("rejects invalid tokens in a series", () => {
    const result = parseDosageSeriesPaste("2.5 -1 3");
    expect(result.kind).toBe("series");
    if (result.kind === "series" && !result.ok) {
      expect(result.message).toMatch(/negative/i);
    }
  });
});

describe("parseSpreadsheetDosageDraft", () => {
  it("accepts zero and empty as zero", () => {
    expect(parseSpreadsheetDosageDraft("0")).toEqual({ ok: true, quantity: 0 });
    expect(parseSpreadsheetDosageDraft("")).toEqual({ ok: true, quantity: 0 });
    expect(parseSpreadsheetDosageDraft("   ")).toEqual({ ok: true, quantity: 0 });
  });

  it("accepts positive finite amounts", () => {
    expect(parseSpreadsheetDosageDraft("12.5")).toEqual({ ok: true, quantity: 12.5 });
  });

  it("rejects non-finite values", () => {
    expect(parseSpreadsheetDosageDraft("abc").ok).toBe(false);
  });

  it("rejects negative values", () => {
    const result = parseSpreadsheetDosageDraft("-1");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.message).toMatch(/negative/i);
    }
  });
});

describe("parseWeekHeaderLabel", () => {
  it("splits default Week N labels for stacked header display", () => {
    expect(parseWeekHeaderLabel("Week 1")).toEqual({ kind: "week-number", weekNumber: "1" });
    expect(parseWeekHeaderLabel("Week 12")).toEqual({ kind: "week-number", weekNumber: "12" });
  });

  it("treats non-Week labels as custom", () => {
    expect(parseWeekHeaderLabel("Transplant")).toEqual({
      kind: "custom",
      label: "Transplant",
    });
  });
});

describe("suggestNextWeekLabel", () => {
  it("suggests the next sequential Week N label", () => {
    const labels = Array.from({ length: 12 }, (_, index) => `Week ${index + 1}`);
    expect(suggestNextWeekLabel(labels, 13)).toBe("Week 13");
  });

  it("uses the greatest week number when labels have gaps", () => {
    expect(suggestNextWeekLabel(["Week 1", "Week 5"], 6)).toBe("Week 6");
  });

  it("falls back to defaultWeekLabel when no Week N labels exist", () => {
    expect(suggestNextWeekLabel(["Transplant", "Vegetative"], 3)).toBe("Week 3");
  });

  it("ignores custom labels when Week N labels are present", () => {
    expect(suggestNextWeekLabel(["Week 2", "Transplant"], 4)).toBe("Week 3");
  });
});

describe("spreadsheet layout constants", () => {
  it("enforces a usable minimum week column width", () => {
    expect(spreadsheetWeekColumnWidthPx).toBeGreaterThanOrEqual(64);
  });

  it("keeps sticky positioning on the fertilizer column", () => {
    expect(spreadsheetFertilizerColumnSx.position).toBe("sticky");
  });
});

describe("buildProgramSpreadsheetModel", () => {
  it("orders week columns by sortOrder", () => {
    const program = createNutritionProgram({ name: "Spring" }, domain);
    const fertilizer = createTestFertilizer({ name: "NPK" }, domain);
    const detail: NutritionProgramDetail = {
      program,
      weeks: [
        {
          week: {
            id: "w2",
            programId: program.id,
            label: "Week 2",
            sortOrder: 2,
          },
          recipe: { id: "r2", weekId: "w2", nutrientDeliveries: [] },
          dosages: [],
        },
        {
          week: {
            id: "w1",
            programId: program.id,
            label: "Week 1",
            sortOrder: 1,
          },
          recipe: { id: "r1", weekId: "w1", nutrientDeliveries: [] },
          dosages: [],
        },
      ],
    };

    const model = buildProgramSpreadsheetModel(detail, new Map([[fertilizer.id, fertilizer]]));
    expect(model.columns.map((column) => column.sortOrder)).toEqual([1, 2]);
  });

  it("orders fertilizer rows by program display order", () => {
    const fertA = createTestFertilizer({ name: "Alpha" }, domain);
    const fertB = createTestFertilizer({ name: "Beta" }, domain);
    const program = createNutritionProgram(
      { name: "Spring", fertilizerDisplayOrderIds: [fertB.id, fertA.id] },
      domain,
    );
    const detail: NutritionProgramDetail = {
      program,
      weeks: [
        {
          week: { id: "w1", programId: program.id, label: "Week 1", sortOrder: 1 },
          recipe: { id: "r1", weekId: "w1", nutrientDeliveries: [] },
          dosages: [
            {
              dosage: {
                id: "d1",
                recipeId: "r1",
                fertilizerId: fertA.id,
                activeSnapshotId: "00000000-0000-4000-8000-000000000002",
                quantity: 1,
                quantityUnit: "G",
                sortOrder: 1,
              },
              snapshot: {
                fertilizerName: fertA.name,
                physicalState: "SOLID",
                packageQuantityValue: 1000,
                packageQuantityUnit: "G",
                netWeightGrams: 1000,
                compositionEntries: [],
              },
            },
            {
              dosage: {
                id: "d2",
                recipeId: "r1",
                fertilizerId: fertB.id,
                activeSnapshotId: "00000000-0000-4000-8000-000000000003",
                quantity: 2,
                quantityUnit: "G",
                sortOrder: 2,
              },
              snapshot: {
                fertilizerName: fertB.name,
                physicalState: "SOLID",
                packageQuantityValue: 1000,
                packageQuantityUnit: "G",
                netWeightGrams: 1000,
                compositionEntries: [],
              },
            },
          ],
        },
      ],
    } as unknown as NutritionProgramDetail;

    const model = buildProgramSpreadsheetModel(
      detail,
      new Map([
        [fertA.id, fertA],
        [fertB.id, fertB],
      ]),
    );
    expect(model.rows.map((row) => row.fertilizerId)).toEqual([fertB.id, fertA.id]);
  });
});