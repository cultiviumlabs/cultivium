/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeProvider } from "@mui/material/styles";
import { appTheme } from "../theme/app-theme";
import { WeekNutrientSummaryPanel } from "./WeekNutrientSummaryPanel";
import type { WeekDosageCostSummary } from "./week-dosage-cost-summary-model";

afterEach(() => {
  cleanup();
});

const availableLine = {
  nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  symbol: "N",
  amountMgPerLiter: 120,
  amountMgInBatch: 1200,
  unavailable: false,
};

const fullCost: WeekDosageCostSummary = {
  status: "full",
  totalAmount: 42.5,
  currencyCode: "BRL",
  includedCount: 2,
  excludedCount: 0,
  totalDisplay: "42.50 BRL",
  warningMessage: null,
};

const partialCost: WeekDosageCostSummary = {
  status: "partial",
  totalAmount: 10,
  currencyCode: "BRL",
  includedCount: 1,
  excludedCount: 1,
  totalDisplay: "10.00 BRL",
  warningMessage: "Partial total — 1 fertilizer without price",
};

const unavailableCost: WeekDosageCostSummary = {
  status: "unavailable",
  totalAmount: null,
  currencyCode: null,
  includedCount: 0,
  excludedCount: 1,
  totalDisplay: "Cost unavailable",
  warningMessage: "Cost unavailable — no price for any fertilizer in this week",
};

const emptyCost: WeekDosageCostSummary = {
  status: "empty",
  totalAmount: 0,
  currencyCode: null,
  includedCount: 0,
  excludedCount: 0,
  totalDisplay: "—",
  warningMessage: null,
};

describe("WeekNutrientSummaryPanel", () => {
  it("shows concentration and total when batch totals are available", () => {
    render(
      <ThemeProvider theme={appTheme}>
        <WeekNutrientSummaryPanel
          weekLabel="Week 2"
          lines={[availableLine]}
          referenceVolumeLiters={10}
          batchTotalsAvailable
          costSummary={fullCost}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText("120 mg/L")).toBeTruthy();
    expect(screen.getByText("1,200 mg")).toBeTruthy();
    expect(screen.getByText(/Total \(10 L batch\)/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Week cost — Week 2" })).toBeTruthy();
    expect(screen.getByText(/42\.50 BRL/)).toBeTruthy();
  });

  it("shows unavailable copy without numeric concentration or total", () => {
    render(
      <ThemeProvider theme={appTheme}>
        <WeekNutrientSummaryPanel
          weekLabel="Week 2"
          lines={[
            {
              nutrientId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
              symbol: "N",
              amountMgPerLiter: null,
              amountMgInBatch: null,
              unavailable: true,
            },
          ]}
          referenceVolumeLiters={10}
          batchTotalsAvailable
          costSummary={partialCost}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText("Unavailable")).toBeTruthy();
    expect(screen.queryByText(/mg\/L/)).toBeNull();
    expect(screen.getByText(/Partial total — 1 fertilizer without price/)).toBeTruthy();
  });

  it("hides batch totals and explains invalid reference volume while showing cost", () => {
    render(
      <ThemeProvider theme={appTheme}>
        <WeekNutrientSummaryPanel
          weekLabel="Week 1"
          lines={[availableLine]}
          referenceVolumeLiters={null}
          batchTotalsAvailable={false}
          costSummary={fullCost}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText("120 mg/L")).toBeTruthy();
    expect(screen.queryByText("1,200 mg")).toBeNull();
    expect(
      screen.getByText(/Enter a positive reference volume \(L\) to see total mass in the batch/i),
    ).toBeTruthy();
    expect(screen.getByText(/42\.50 BRL/)).toBeTruthy();
  });

  it("shows unavailable cost copy and warning", () => {
    render(
      <ThemeProvider theme={appTheme}>
        <WeekNutrientSummaryPanel
          weekLabel="Week 1"
          lines={[availableLine]}
          referenceVolumeLiters={10}
          batchTotalsAvailable
          costSummary={unavailableCost}
        />
      </ThemeProvider>,
    );

    expect(screen.getAllByText(/Cost unavailable/).length).toBeGreaterThan(0);
    expect(screen.getByText(/no price for any fertilizer in this week/i)).toBeTruthy();
  });

  it("shows empty cost copy when week has no dosages", () => {
    render(
      <ThemeProvider theme={appTheme}>
        <WeekNutrientSummaryPanel
          weekLabel="Week 1"
          lines={[]}
          referenceVolumeLiters={10}
          batchTotalsAvailable
          costSummary={emptyCost}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText(/Add dosages in this week to estimate cost/i)).toBeTruthy();
  });
});