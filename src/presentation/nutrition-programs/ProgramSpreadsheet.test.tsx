/** @vitest-environment jsdom */
import type { ComponentProps } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { createFertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createDosage } from "../../domain/nutrition-programs/dosage";
import { createNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";
import { appTheme } from "../theme/app-theme";
import { ProgramSpreadsheet } from "./ProgramSpreadsheet";
import { spreadsheetWeekColumnWidthPx } from "./program-spreadsheet-model";
import { buildWeekDosageCostSummary } from "./week-dosage-cost-summary-model";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

afterEach(() => {
  cleanup();
});

function buildDetail(
  quantity = 5,
): {
  detail: NutritionProgramDetail;
  fertilizer: ReturnType<typeof createTestFertilizer>;
  draftKey: string;
} {
  const program = createNutritionProgram({ name: "Spring" }, domain);
  const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
  const weekId = "00000000-0000-4000-8000-000000000099";
  const recipeId = "00000000-0000-4000-8000-000000000098";
  const dosage = createDosage(
    {
      recipeId,
      fertilizerId: fertilizer.id,
      activeSnapshotId: "00000000-0000-4000-8000-000000000096",
      quantity,
      quantityUnit: "G",
      sortOrder: 1,
    },
    domain,
  );
  const composition = createFertilizerComposition(
    {
      fertilizerId: fertilizer.id,
      nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      nutrientSymbol: "N",
      declaredValue: 10,
      concentrationBase: "PERCENT_MASS_MASS",
      chemicalForm: "N",
    },
    domain,
  );
  const snapshot = buildDosageSnapshot(
    {
      fertilizer,
      compositions: [composition],
      snapshotOrigin: "USER_REVISION",
      quantity,
      quantityUnit: "G",
      referenceVolume: program.referenceVolume,
      referenceVolumeUnit: "L",
    },
    domain,
  );

  const detail: NutritionProgramDetail = {
    program,
    weeks: [
      {
        week: { id: weekId, programId: program.id, label: "Week 1", sortOrder: 1 },
        recipe: { id: recipeId, weekId, nutrientDeliveries: [] },
        dosages: [{ dosage: { ...dosage, activeSnapshotId: snapshot.id }, snapshot }],
      },
    ],
  };

  return { detail, fertilizer, draftKey: `${fertilizer.id}:${recipeId}` };
}

function renderSheet(
  overrides: Partial<ComponentProps<typeof ProgramSpreadsheet>> & {
    detail: NutritionProgramDetail;
    fertilizers: ReturnType<typeof createTestFertilizer>[];
  },
) {
  return render(
    <ThemeProvider theme={appTheme}>
      <ProgramSpreadsheet
        cellDrafts={{}}
        cellFieldErrors={{}}
        onCellDraftChange={() => undefined}
        onCellFieldError={() => undefined}
        onRevertCellDraft={() => undefined}
        onCommitCell={() => undefined}
        onPasteDosageSeries={() => undefined}
        focusedCellKey={null}
        onFocusCell={() => undefined}
        onWeekSelect={() => undefined}
        onWeekManage={() => undefined}
        onRemoveFertilizerClick={() => undefined}
        weekCostByWeekId={new Map()}
        {...overrides}
      />
    </ThemeProvider>,
  );
}

function dosageInput(): HTMLInputElement {
  return screen.getByRole("spinbutton");
}

describe("ProgramSpreadsheet", () => {
  it("shows a cost row under fertilizer rows with week totals", () => {
    const { detail, fertilizer } = buildDetail(100);
    const price = createFertilizerPrice(
      {
        fertilizerId: fertilizer.id,
        monetaryAmount: 50,
        currencyCode: "BRL",
        packageContent: 1,
        packageContentUnit: "KG",
        effectiveDate: "2026-12-07",
      },
      domain,
    );
    const weekId = detail.weeks[0]!.week.id;
    const weekCost = buildWeekDosageCostSummary(
      detail,
      weekId,
      {},
      new Map([[fertilizer.id, fertilizer]]),
      new Map([[fertilizer.id, price]]),
    );

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      weekCostByWeekId: new Map([[weekId, weekCost]]),
    });

    expect(screen.getByText("Cost")).toBeTruthy();
    expect(screen.getByText("5.00 BRL")).toBeTruthy();
  });

  it("does not open removal when clicking the fertilizer name", () => {
    const { detail, fertilizer } = buildDetail();
    const onRemoveFertilizerClick = vi.fn();

    renderSheet({ detail, fertilizers: [fertilizer], onRemoveFertilizerClick });

    fireEvent.click(screen.getByText("Calcium nitrate"));
    expect(onRemoveFertilizerClick).not.toHaveBeenCalled();
  });

  it("opens removal flow from the explicit remove control", () => {
    const { detail, fertilizer } = buildDetail();
    const onRemoveFertilizerClick = vi.fn();

    renderSheet({ detail, fertilizers: [fertilizer], onRemoveFertilizerClick });

    const removeButtons = screen.getAllByRole("button", {
      name: "Remove Calcium nitrate from program",
    });
    fireEvent.click(removeButtons[0]!);
    expect(onRemoveFertilizerClick).toHaveBeenCalledWith(fertilizer.id, "Calcium nitrate");
  });

  it("commits valid dosage on blur", () => {
    const { detail, fertilizer, draftKey } = buildDetail();
    const onCommitCell = vi.fn();

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      cellDrafts: { [draftKey]: "10" },
      onCommitCell,
    });

    fireEvent.blur(dosageInput());
    expect(onCommitCell).toHaveBeenCalledWith(
      fertilizer.id,
      "00000000-0000-4000-8000-000000000098",
      10,
      expect.any(String),
    );
  });

  it("shows validation error for negative dosage and does not commit", () => {
    const { detail, fertilizer, draftKey } = buildDetail();
    const onCommitCell = vi.fn();
    const onCellFieldError = vi.fn();

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      cellDrafts: { [draftKey]: "-3" },
      onCommitCell,
      onCellFieldError,
    });

    fireEvent.blur(dosageInput());
    expect(onCommitCell).not.toHaveBeenCalled();
    expect(onCellFieldError).toHaveBeenCalledWith(draftKey, expect.stringMatching(/negative/i));
  });

  it("shows validation error for non-finite dosage", () => {
    const { detail, fertilizer, draftKey } = buildDetail();
    const onCommitCell = vi.fn();
    const onCellFieldError = vi.fn();

    const { rerender } = renderSheet({
      detail,
      fertilizers: [fertilizer],
      cellDrafts: { [draftKey]: "Infinity" },
      focusedCellKey: draftKey,
      onCommitCell,
      onCellFieldError,
    });

    fireEvent.keyDown(dosageInput(), { key: "Enter" });
    expect(onCommitCell).not.toHaveBeenCalled();
    expect(onCellFieldError).toHaveBeenCalled();

    rerender(
      <ThemeProvider theme={appTheme}>
        <ProgramSpreadsheet
          detail={detail}
          fertilizers={[fertilizer]}
          cellDrafts={{ [draftKey]: "Infinity" }}
          cellFieldErrors={{ [draftKey]: "Enter a valid amount (zero or greater)." }}
          onCellDraftChange={() => undefined}
          onCellFieldError={onCellFieldError}
          onRevertCellDraft={() => undefined}
          onCommitCell={onCommitCell}
          onPasteDosageSeries={() => undefined}
          focusedCellKey={draftKey}
          onFocusCell={() => undefined}
          onWeekSelect={() => undefined}
        onWeekManage={() => undefined}
          onRemoveFertilizerClick={() => undefined}
          weekCostByWeekId={new Map()}
        />
      </ThemeProvider>,
    );

    expect(screen.getByRole("alert").textContent).toMatch(/valid amount/i);
    expect(dosageInput().getAttribute("aria-invalid")).toBe("true");
  });

  it("commits zero and empty drafts", () => {
    const { detail, fertilizer, draftKey } = buildDetail(0);
    const onCommitCell = vi.fn();

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      cellDrafts: { [draftKey]: "" },
      onCommitCell,
    });

    fireEvent.blur(dosageInput());
    expect(onCommitCell).toHaveBeenCalledWith(
      fertilizer.id,
      "00000000-0000-4000-8000-000000000098",
      0,
      expect.any(String),
    );
  });

  it("reverts invalid draft on Escape", () => {
    const { detail, fertilizer, draftKey } = buildDetail();
    const onRevertCellDraft = vi.fn();

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      cellDrafts: { [draftKey]: "-4" },
      cellFieldErrors: { [draftKey]: "Amount cannot be negative." },
      focusedCellKey: draftKey,
      onRevertCellDraft,
    });

    fireEvent.keyDown(dosageInput(), { key: "Escape" });
    expect(onRevertCellDraft).toHaveBeenCalledWith(draftKey);
  });

  it("blocks Tab navigation when validation fails", () => {
    const { detail, fertilizer, draftKey } = buildDetail();
    const onFocusCell = vi.fn();

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      cellDrafts: { [draftKey]: "-1" },
      focusedCellKey: draftKey,
      onFocusCell,
    });

    onFocusCell.mockClear();
    fireEvent.keyDown(dosageInput(), { key: "Tab" });
    expect(onFocusCell).not.toHaveBeenCalled();
  });

  it("allows arrow navigation without committing invalid draft", () => {
    const { detail, fertilizer, draftKey } = buildDetail();
    const onFocusCell = vi.fn();
    const onCommitCell = vi.fn();

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      cellDrafts: { [draftKey]: "-1" },
      focusedCellKey: draftKey,
      onFocusCell,
      onCommitCell,
    });

    fireEvent.keyDown(dosageInput(), { key: "ArrowRight" });
    expect(onCommitCell).not.toHaveBeenCalled();
    expect(onFocusCell).toHaveBeenCalled();
  });

  it("renders persistence error from parent state", () => {
    const { detail, fertilizer, draftKey } = buildDetail();

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      cellDrafts: { [draftKey]: "8" },
      cellFieldErrors: { [draftKey]: "Could not save dosage." },
      focusedCellKey: draftKey,
    });

    const alert = screen.getByRole("alert");
    expect(within(alert).getByText("Could not save dosage.")).toBeTruthy();
    expect(dosageInput().value).toBe("8");
  });

  it("selects week from header without opening manage", () => {
    const { detail, fertilizer } = buildDetail();
    const onWeekSelect = vi.fn();
    const onWeekManage = vi.fn();

    renderSheet({ detail, fertilizers: [fertilizer], onWeekSelect, onWeekManage });

    fireEvent.click(screen.getByRole("button", { name: "Select Week 1" }));
    expect(onWeekSelect).toHaveBeenCalledWith("00000000-0000-4000-8000-000000000099");
    expect(onWeekManage).not.toHaveBeenCalled();
  });

  it("opens manage from the dedicated control", () => {
    const { detail, fertilizer } = buildDetail();
    const onWeekManage = vi.fn();

    renderSheet({ detail, fertilizers: [fertilizer], onWeekManage });

    fireEvent.click(screen.getByRole("button", { name: "Manage Week 1" }));
    expect(onWeekManage).toHaveBeenCalledWith(
      "00000000-0000-4000-8000-000000000099",
      "Week 1",
    );
  });

  it("applies minimum week column width on col elements", () => {
    const { detail, fertilizer } = buildDetail();
    const { container } = renderSheet({ detail, fertilizers: [fertilizer] });
    const cols = container.querySelectorAll("col");
    expect(cols.length).toBeGreaterThan(1);
    const weekCol = cols[1] as HTMLTableColElement;
    expect(weekCol.style.width).toBe(`${spreadsheetWeekColumnWidthPx}px`);
  });

  it("renders wide grids with fixed-width week columns for horizontal scrolling", () => {
    const program = createNutritionProgram({ name: "Wide plan" }, domain);
    const fertilizer = createTestFertilizer({ name: "NPK" }, domain);
    const weeks = Array.from({ length: 16 }, (_, index) => {
      const sortOrder = index + 1;
      const weekId = `00000000-0000-4000-8000-${String(100 + sortOrder).padStart(12, "0")}`;
      const recipeId = `00000000-0000-4000-8001-${String(100 + sortOrder).padStart(12, "0")}`;
      return {
        week: { id: weekId, programId: program.id, label: `Week ${sortOrder}`, sortOrder },
        recipe: { id: recipeId, weekId, nutrientDeliveries: [] },
        dosages: [],
      };
    });
    const detail: NutritionProgramDetail = { program, weeks };

    const { container } = renderSheet({ detail, fertilizers: [fertilizer] });
    const weekCols = container.querySelectorAll("col");
    expect(weekCols.length).toBe(17);
    for (let index = 1; index < weekCols.length; index += 1) {
      const weekCol = weekCols[index] as HTMLTableColElement;
      expect(weekCol.style.width).toBe(`${spreadsheetWeekColumnWidthPx}px`);
    }
  });

  it("calls onPasteDosageSeries when pasting a multi-value series", () => {
    const { detail, fertilizer, draftKey } = buildDetail();
    const onPasteDosageSeries = vi.fn();

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      focusedCellKey: draftKey,
      onPasteDosageSeries,
    });

    fireEvent.paste(dosageInput(), {
      clipboardData: {
        getData: () => "1 2 3",
      },
    });

    expect(onPasteDosageSeries).toHaveBeenCalledWith(fertilizer.id, [1, 2, 3], draftKey);
  });

  it("does not intercept paste for a single value", () => {
    const { detail, fertilizer, draftKey } = buildDetail();
    const onPasteDosageSeries = vi.fn();

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      focusedCellKey: draftKey,
      onPasteDosageSeries,
    });

    fireEvent.paste(dosageInput(), {
      clipboardData: {
        getData: () => "4.5",
      },
    });

    expect(onPasteDosageSeries).not.toHaveBeenCalled();
  });

  it("exposes pressed state on the selected week header", () => {
    const { detail, fertilizer } = buildDetail();

    renderSheet({
      detail,
      fertilizers: [fertilizer],
      selectedWeekId: "00000000-0000-4000-8000-000000000099",
    });

    expect(screen.getByRole("button", { name: "Select Week 1" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });
});