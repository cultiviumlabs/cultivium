/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppServices } from "../../composition/app-services";
import type { DosageAppApi } from "../../composition/create-dosage-api";
import type { NutritionProgramAppApi } from "../../composition/create-nutrition-program-api";
import { buildDosageSnapshot } from "../../domain/dosage-snapshots/build-dosage-snapshot";
import { createFertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import { createFertilizerComposition } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { type Fertilizer } from "../../domain/fertilizers/fertilizer";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createDosage } from "../../domain/nutrition-programs/dosage";
import { createNutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";
import { AppServicesProvider } from "../context/AppServicesContext";
import { appTheme } from "../theme/app-theme";
import {
  defaultStartupInfo,
  emptyDosagesApi,
  emptyLegacyMigrationApi,
  emptyLocalBackupApi,
  emptyFertilizerPricesApi,
  emptyNutritionFormulationApi,
  emptyNutritionProgramsApi,
} from "../test-helpers/default-app-services-extras";
import { NutritionProgramDetailPage } from "./NutritionProgramDetailPage";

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

async function unusedApiMethod(): Promise<never> {
  throw new Error("Unexpected API method call.");
}

function buildProgramDetail(fertilizer: Fertilizer): NutritionProgramDetail {
  const program = createNutritionProgram({ name: "Spring plan" }, domain);
  const weekId = "00000000-0000-4000-8000-000000000011";
  const recipeId = "00000000-0000-4000-8000-000000000012";
  const dosage = createDosage(
    {
      recipeId,
      fertilizerId: fertilizer.id,
      activeSnapshotId: "00000000-0000-4000-8000-000000000014",
      quantity: 0,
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
      quantity: 0,
      quantityUnit: "G",
      referenceVolume: program.referenceVolume,
      referenceVolumeUnit: "L",
    },
    domain,
  );

  return {
    program,
    weeks: [
      {
        week: { id: weekId, programId: program.id, label: "Week 1", sortOrder: 1 },
        recipe: { id: recipeId, weekId, nutrientDeliveries: [] },
        dosages: [{ dosage: { ...dosage, activeSnapshotId: snapshot.id }, snapshot }],
      },
    ],
  };
}

function buildTwelveWeekProgramDetail(fertilizer: Fertilizer): NutritionProgramDetail {
  const program = createNutritionProgram({ name: "Twelve week plan" }, domain);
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

  const weeks = Array.from({ length: 12 }, (_, index) => {
    const sortOrder = index + 1;
    const weekId = `00000000-0000-4000-8000-${String(200 + sortOrder).padStart(12, "0")}`;
    const recipeId = `00000000-0000-4000-8001-${String(200 + sortOrder).padStart(12, "0")}`;
    const dosage = createDosage(
      {
        recipeId,
        fertilizerId: fertilizer.id,
        activeSnapshotId: `00000000-0000-4000-8002-${String(200 + sortOrder).padStart(12, "0")}`,
        quantity: 0,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );
    const snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_REVISION",
        quantity: 0,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: "L",
      },
      domain,
    );
    return {
      week: {
        id: weekId,
        programId: program.id,
        label: `Week ${sortOrder}`,
        sortOrder,
      },
      recipe: { id: recipeId, weekId, nutrientDeliveries: [] },
      dosages: [{ dosage: { ...dosage, activeSnapshotId: snapshot.id }, snapshot }],
    };
  });

  return { program, weeks };
}

const SAMPLE_TWELVE_WEEK_SERIES =
  "2.5 5.2 7.0 8.5 7.6 7.6 6.6 6.6 6.6 4.7 4.7 2.8";

const nitrogenNutrient = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  name: "Nitrogen",
  symbol: "N",
  category: "macronutriente" as const,
  atomicMass: 14.007,
  isArchived: false,
  createdAt: "2026-12-07T00:00:00.000Z",
  updatedAt: "2026-12-07T00:00:00.000Z",
};

function createServices(
  nutritionPrograms: NutritionProgramAppApi,
  fertilizerList: () => Promise<readonly Fertilizer[]>,
  fertilizerPrices = emptyFertilizerPricesApi,
  dosages: DosageAppApi = emptyDosagesApi,
): AppServices {
  return {
    nutrients: {
      list: async () => [nitrogenNutrient],
      get: unusedApiMethod,
      create: unusedApiMethod,
      update: unusedApiMethod,
      archive: unusedApiMethod,
      unarchive: unusedApiMethod,
      delete: unusedApiMethod,
    },
    fertilizers: {
      list: fertilizerList,
      get: unusedApiMethod,
      create: unusedApiMethod,
      createWithCompositions: unusedApiMethod,
      update: unusedApiMethod,
      updateWithCompositions: unusedApiMethod,
      archive: unusedApiMethod,
      unarchive: unusedApiMethod,
      delete: unusedApiMethod,
    },
    fertilizerCompositions: {} as never,
    dosages,
    legacyMigration: emptyLegacyMigrationApi,
    localBackup: emptyLocalBackupApi,
    nutritionPrograms,
    nutritionFormulation: emptyNutritionFormulationApi,
    fertilizerPrices,
    startup: defaultStartupInfo,
  };
}

function renderPage(services: AppServices, programId: string) {
  return render(
    <ThemeProvider theme={appTheme}>
      <MemoryRouter initialEntries={[`/programs/${programId}`]}>
        <AppServicesProvider services={services}>
          <Routes>
            <Route path="/programs/:programId" element={<NutritionProgramDetailPage />} />
          </Routes>
        </AppServicesProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe("NutritionProgramDetailPage", () => {
  it("does not show external remove week or fertilizer button rows", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);
    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("heading", { name: "Spring plan" });
    expect(screen.queryByRole("button", { name: "Remove Week 1" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Remove Calcium nitrate$/ })).toBeNull();
  });

  it("opens edit program dialog with current metadata prepopulated", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const base = buildProgramDetail(fertilizer);
    const detail = {
      ...base,
      program: createNutritionProgram(
        { name: "Spring plan", description: "Greenhouse batch" },
        { ...domain, createId: () => base.program.id },
      ),
    };

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("heading", { name: "Spring plan" });
    fireEvent.click(screen.getByRole("button", { name: "Edit program" }));
    const dialog = screen.getByRole("dialog", { name: "Edit program" });
    expect(within(dialog).getByDisplayValue("Spring plan")).toBeTruthy();
    expect(within(dialog).getByDisplayValue("Greenhouse batch")).toBeTruthy();
  });

  it("saves program metadata and updates the header", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const base = buildProgramDetail(fertilizer);
    const detail = {
      ...base,
      program: createNutritionProgram(
        { name: "Spring plan", description: "Old notes" },
        { ...domain, createId: () => base.program.id },
      ),
    };
    const updatedProgram = createNutritionProgram(
      { name: "Summer plan", description: "New notes" },
      { ...domain, createId: () => base.program.id },
    );
    const getDetail = vi
      .fn()
      .mockResolvedValueOnce(detail)
      .mockResolvedValueOnce({ ...detail, program: updatedProgram })
      .mockResolvedValue({ ...detail, program: updatedProgram });
    const updateMetadata = vi.fn(async () => updatedProgram);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail,
          updateMetadata,
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("button", { name: "Edit program" });
    fireEvent.click(screen.getByRole("button", { name: "Edit program" }));
    const dialog = screen.getByRole("dialog", { name: "Edit program" });
    fireEvent.change(within(dialog).getByDisplayValue("Spring plan"), {
      target: { value: "Summer plan" },
    });
    fireEvent.change(within(dialog).getByDisplayValue("Old notes"), {
      target: { value: "New notes" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(updateMetadata).toHaveBeenCalledWith(detail.program.id, {
        name: "Summer plan",
        description: "New notes",
      });
    });
    expect(await screen.findByRole("heading", { name: "Summer plan" })).toBeTruthy();
    expect(screen.getByText("New notes")).toBeTruthy();
  });

  it("keeps metadata draft when save fails", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);
    const updateMetadata = vi.fn(async () => {
      throw new Error("Network failed");
    });

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
          updateMetadata,
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("button", { name: "Edit program" });
    fireEvent.click(screen.getByRole("button", { name: "Edit program" }));
    const dialog = screen.getByRole("dialog", { name: "Edit program" });
    fireEvent.change(within(dialog).getByDisplayValue("Spring plan"), {
      target: { value: "Draft title" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(await within(dialog).findByRole("alert")).toBeTruthy();
    expect(within(dialog).getByDisplayValue("Draft title")).toBeTruthy();
    expect(updateMetadata).toHaveBeenCalledTimes(1);
  });

  it("discards metadata edits on cancel", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("button", { name: "Edit program" });
    fireEvent.click(screen.getByRole("button", { name: "Edit program" }));
    const dialog = screen.getByRole("dialog", { name: "Edit program" });
    fireEvent.change(within(dialog).getByDisplayValue("Spring plan"), {
      target: { value: "Draft title" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Edit program" })).toBeNull();
    });
    expect(screen.getByRole("heading", { name: "Spring plan" })).toBeTruthy();
  });

  it("opens week edit dialog from column header and saves label", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);
    const weekId = detail.weeks[0]!.week.id;
    const updateWeekLabel = vi.fn(async () => detail.weeks[0]!.week);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
          updateWeekLabel,
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("button", { name: "Select Week 1" });
    fireEvent.click(screen.getByRole("button", { name: "Manage Week 1" }));
    const editDialog = screen.getByRole("dialog", { name: "Edit week" });
    fireEvent.change(within(editDialog).getByDisplayValue("Week 1"), {
      target: { value: "Transplant" },
    });
    fireEvent.click(within(editDialog).getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(updateWeekLabel).toHaveBeenCalledWith(detail.program.id, weekId, "Transplant");
    });
  });

  it("opens delete week confirmation from week edit dialog", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("button", { name: "Select Week 1" });
    fireEvent.click(screen.getByRole("button", { name: "Manage Week 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete week" }));

    expect(await screen.findByRole("dialog", { name: "Remove week?" })).toBeTruthy();
  });

  it("does not open remove dialog when clicking fertilizer name text", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByText(/Calcium nitrate/);
    fireEvent.click(screen.getByText(/Calcium nitrate/));
    expect(screen.queryByRole("dialog", { name: "Remove fertilizer row?" })).toBeNull();
  });

  it("opens remove fertilizer confirmation from explicit remove control", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("button", { name: "Remove Calcium nitrate from program" });
    fireEvent.click(screen.getByRole("button", { name: "Remove Calcium nitrate from program" }));
    expect(await screen.findByRole("dialog", { name: "Remove fertilizer row?" })).toBeTruthy();
  });

  it("canceling fertilizer removal keeps the row", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
          removeFertilizer: vi.fn(async () => ({ removedCount: 1 })),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Remove Calcium nitrate from program" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Remove fertilizer row?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Remove fertilizer row?" })).toBeNull();
    });
    expect(screen.getByText(/Calcium nitrate/)).toBeTruthy();
  });

  it("confirms fertilizer removal through the dialog", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);
    const removeFertilizer = vi.fn(async () => ({ removedCount: 1 }));
    const getDetail = vi.fn(async () => detail);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail,
          removeFertilizer,
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Remove Calcium nitrate from program" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Remove fertilizer row?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove fertilizer" }));
    await waitFor(() => {
      expect(removeFertilizer).toHaveBeenCalledWith(detail.program.id, fertilizer.id);
    });
  });

  it("shows cell validation for negative dosage and does not call revise", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);
    const reviseApplication = vi.fn();

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
        emptyFertilizerPricesApi,
        { ...emptyDosagesApi, reviseApplication },
      ),
      detail.program.id,
    );

    const input = await screen.findByDisplayValue("0");
    fireEvent.change(input, { target: { value: "-2" } });
    fireEvent.blur(input);
    expect((await screen.findByRole("alert")).textContent).toMatch(/negative/i);
    expect(reviseApplication).not.toHaveBeenCalled();
    expect((input as HTMLInputElement).value).toBe("-2");
  });

  it("shows cell error when persistence fails", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);
    const reviseApplication = vi.fn(async () => {
      throw new Error("Network failed");
    });
    const getDetail = vi.fn(async () => detail);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail,
        },
        async () => [fertilizer],
        emptyFertilizerPricesApi,
        { ...emptyDosagesApi, reviseApplication },
      ),
      detail.program.id,
    );

    const input = await screen.findByDisplayValue("0");
    fireEvent.change(input, { target: { value: "4" } });
    fireEvent.blur(input);
    await waitFor(() => {
      expect(reviseApplication).toHaveBeenCalled();
    });
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByDisplayValue("4")).toBeTruthy();
  });

  it("shows dosage cost when a spreadsheet cell is focused", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const program = createNutritionProgram({ name: "Spring plan" }, domain);
    const weekId = "00000000-0000-4000-8000-000000000011";
    const recipeId = "00000000-0000-4000-8000-000000000012";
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
    const price = createFertilizerPrice(
      {
        fertilizerId: fertilizer.id,
        packageContent: 1,
        packageContentUnit: "KG",
        monetaryAmount: 10,
        currencyCode: "USD",
        effectiveDate: "2026-12-07",
      },
      domain,
    );
    const snapshot = buildDosageSnapshot(
      {
        fertilizer,
        compositions: [composition],
        snapshotOrigin: "USER_CREATION",
        quantity: 5,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: "L",
        vigentePrice: price,
      },
      domain,
    );
    const dosage = createDosage(
      {
        recipeId,
        fertilizerId: fertilizer.id,
        activeSnapshotId: snapshot.id,
        quantity: 5,
        quantityUnit: "G",
        sortOrder: 1,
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

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("heading", { name: "Spring plan" });
    const cellInput = screen.getByDisplayValue("5");
    fireEvent.focus(cellInput);

    expect(await screen.findByRole("heading", { name: "Dosage cost — Calcium nitrate, Week 1" }));
    expect(screen.getByText(/Estimated cost/i)).toBeTruthy();
    expect(screen.getByText(/price date 2026-12-07/i)).toBeTruthy();
  });

  it("estimates cost from catalog price when the snapshot has no captured price", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);
    const price = createFertilizerPrice(
      {
        fertilizerId: fertilizer.id,
        packageContent: 1,
        packageContentUnit: "KG",
        monetaryAmount: 50,
        currencyCode: "BRL",
        effectiveDate: "2026-12-07",
      },
      domain,
    );

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
        {
          ...emptyFertilizerPricesApi,
          resolveVigente: vi.fn(async () => ({ status: "PRESENT" as const, price })),
        },
      ),
      detail.program.id,
    );

    await screen.findByRole("heading", { name: "Spring plan" });
    fireEvent.focus(screen.getByDisplayValue("0"));

    expect(await screen.findByRole("heading", { name: "Dosage cost — Calcium nitrate, Week 1" }));
    expect(screen.getByText(/Estimated cost 0.00 BRL from current catalog price/i)).toBeTruthy();
    expect(screen.getByText(/0.05 BRL per g/i)).toBeTruthy();

    const cell = screen.getByDisplayValue("0");
    fireEvent.change(cell, { target: { value: "200" } });
    expect(screen.getByText(/Estimated cost 10.00 BRL from current catalog price/i)).toBeTruthy();
  });

  it("shows week nutrient summary defaulting to Week 1", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    expect(await screen.findByRole("heading", { name: "Week nutrients — Week 1" })).toBeTruthy();
    expect(screen.getByText("N")).toBeTruthy();
    expect(screen.getByText("0 mg/L")).toBeTruthy();
    expect(screen.getByText("0 mg")).toBeTruthy();
    expect(screen.getByText(/Total \(100 L batch\)/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Week cost — Week 1" })).toBeTruthy();
    expect(screen.getAllByText("Cost unavailable").length).toBeGreaterThanOrEqual(1);
  });

  it("shows week cost total in the nutrient summary from catalog price", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);
    const price = createFertilizerPrice(
      {
        fertilizerId: fertilizer.id,
        packageContent: 1,
        packageContentUnit: "KG",
        monetaryAmount: 50,
        currencyCode: "BRL",
        effectiveDate: "2026-12-07",
      },
      domain,
    );

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
        {
          ...emptyFertilizerPricesApi,
          resolveVigente: vi.fn(async () => ({ status: "PRESENT" as const, price })),
        },
      ),
      detail.program.id,
    );

    await screen.findByRole("heading", { name: "Week nutrients — Week 1" });
    expect(screen.getByRole("heading", { name: "Week cost — Week 1" })).toBeTruthy();
    expect(screen.getAllByText(/0\.00 BRL/).length).toBeGreaterThanOrEqual(2);

    const cell = screen.getByDisplayValue("0");
    fireEvent.change(cell, { target: { value: "200" } });
    expect(screen.getAllByText(/10\.00 BRL/).length).toBeGreaterThanOrEqual(2);
  });

  it("keeps summary on selected week when hovering another column header", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const program = createNutritionProgram({ name: "Spring plan" }, domain);
    const week1Id = "00000000-0000-4000-8000-000000000011";
    const week5Id = "00000000-0000-4000-8000-000000000015";
    const recipe1 = "00000000-0000-4000-8000-000000000012";
    const recipe5 = "00000000-0000-4000-8000-000000000016";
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
        snapshotOrigin: "USER_CREATION",
        quantity: 0,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: "L",
      },
      domain,
    );
    const dosage = createDosage(
      {
        recipeId: recipe1,
        fertilizerId: fertilizer.id,
        activeSnapshotId: snapshot.id,
        quantity: 0,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );
    const detail: NutritionProgramDetail = {
      program,
      weeks: [
        {
          week: { id: week1Id, programId: program.id, label: "Week 1", sortOrder: 1 },
          recipe: { id: recipe1, weekId: week1Id, nutrientDeliveries: [] },
          dosages: [{ dosage, snapshot }],
        },
        {
          week: { id: week5Id, programId: program.id, label: "Week 5", sortOrder: 5 },
          recipe: { id: recipe5, weekId: week5Id, nutrientDeliveries: [] },
          dosages: [
            {
              dosage: { ...dosage, recipeId: recipe5 },
              snapshot,
            },
          ],
        },
      ],
    };

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("heading", { name: "Week nutrients — Week 1" });
    const week5Header = screen.getByRole("button", { name: "Select Week 5" }).closest("th");
    expect(week5Header).toBeTruthy();
    fireEvent.mouseEnter(week5Header!);
    expect(screen.getByRole("heading", { name: "Week nutrients — Week 1" })).toBeTruthy();
    fireEvent.mouseLeave(week5Header!);
    expect(screen.getByRole("heading", { name: "Week nutrients — Week 1" })).toBeTruthy();
  });

  it("changes summary week when selecting another column header", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const program = createNutritionProgram({ name: "Spring plan" }, domain);
    const week1Id = "00000000-0000-4000-8000-000000000011";
    const week5Id = "00000000-0000-4000-8000-000000000015";
    const recipe1 = "00000000-0000-4000-8000-000000000012";
    const recipe5 = "00000000-0000-4000-8000-000000000016";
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
        snapshotOrigin: "USER_CREATION",
        quantity: 0,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: "L",
      },
      domain,
    );
    const dosage = createDosage(
      {
        recipeId: recipe1,
        fertilizerId: fertilizer.id,
        activeSnapshotId: snapshot.id,
        quantity: 0,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );
    const detail: NutritionProgramDetail = {
      program,
      weeks: [
        {
          week: { id: week1Id, programId: program.id, label: "Week 1", sortOrder: 1 },
          recipe: { id: recipe1, weekId: week1Id, nutrientDeliveries: [] },
          dosages: [{ dosage, snapshot }],
        },
        {
          week: { id: week5Id, programId: program.id, label: "Week 5", sortOrder: 5 },
          recipe: { id: recipe5, weekId: week5Id, nutrientDeliveries: [] },
          dosages: [
            {
              dosage: { ...dosage, recipeId: recipe5 },
              snapshot,
            },
          ],
        },
      ],
    };

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("heading", { name: "Week nutrients — Week 1" });
    fireEvent.click(screen.getByRole("button", { name: "Select Week 5" }));
    expect(await screen.findByRole("heading", { name: "Week nutrients — Week 5" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Select Week 5" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("selects week from keyboard activation on the header control", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const program = createNutritionProgram({ name: "Spring plan" }, domain);
    const week1Id = "00000000-0000-4000-8000-000000000011";
    const week5Id = "00000000-0000-4000-8000-000000000015";
    const recipe1 = "00000000-0000-4000-8000-000000000012";
    const recipe5 = "00000000-0000-4000-8000-000000000016";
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
        snapshotOrigin: "USER_CREATION",
        quantity: 0,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: "L",
      },
      domain,
    );
    const dosage = createDosage(
      {
        recipeId: recipe1,
        fertilizerId: fertilizer.id,
        activeSnapshotId: snapshot.id,
        quantity: 0,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );
    const detail: NutritionProgramDetail = {
      program,
      weeks: [
        {
          week: { id: week1Id, programId: program.id, label: "Week 1", sortOrder: 1 },
          recipe: { id: recipe1, weekId: week1Id, nutrientDeliveries: [] },
          dosages: [{ dosage, snapshot }],
        },
        {
          week: { id: week5Id, programId: program.id, label: "Week 5", sortOrder: 5 },
          recipe: { id: recipe5, weekId: week5Id, nutrientDeliveries: [] },
          dosages: [
            {
              dosage: { ...dosage, recipeId: recipe5 },
              snapshot,
            },
          ],
        },
      ],
    };

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByRole("heading", { name: "Week nutrients — Week 1" });
    const selectWeek5 = screen.getByRole("button", { name: "Select Week 5" });
    selectWeek5.focus();
    fireEvent.keyDown(selectWeek5, { key: " ", code: "Space" });
    fireEvent.keyUp(selectWeek5, { key: " ", code: "Space" });
    expect(await screen.findByRole("heading", { name: "Week nutrients — Week 5" })).toBeTruthy();
  });

  it("selects nearest remaining week when the selected week is removed", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const program = createNutritionProgram({ name: "Spring plan" }, domain);
    const week1Id = "00000000-0000-4000-8000-000000000011";
    const week2Id = "00000000-0000-4000-8000-000000000012";
    const week3Id = "00000000-0000-4000-8000-000000000013";
    const recipe1 = "00000000-0000-4000-8000-000000000021";
    const recipe2 = "00000000-0000-4000-8000-000000000022";
    const recipe3 = "00000000-0000-4000-8000-000000000023";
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
        snapshotOrigin: "USER_CREATION",
        quantity: 0,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: "L",
      },
      domain,
    );
    const dosageFor = (recipeId: string) =>
      createDosage(
        {
          recipeId,
          fertilizerId: fertilizer.id,
          activeSnapshotId: snapshot.id,
          quantity: 0,
          quantityUnit: "G",
          sortOrder: 1,
        },
        domain,
      );
    const detailWithThree: NutritionProgramDetail = {
      program,
      weeks: [
        {
          week: { id: week1Id, programId: program.id, label: "Week 1", sortOrder: 1 },
          recipe: { id: recipe1, weekId: week1Id, nutrientDeliveries: [] },
          dosages: [{ dosage: dosageFor(recipe1), snapshot }],
        },
        {
          week: { id: week2Id, programId: program.id, label: "Week 2", sortOrder: 2 },
          recipe: { id: recipe2, weekId: week2Id, nutrientDeliveries: [] },
          dosages: [{ dosage: dosageFor(recipe2), snapshot }],
        },
        {
          week: { id: week3Id, programId: program.id, label: "Week 3", sortOrder: 3 },
          recipe: { id: recipe3, weekId: week3Id, nutrientDeliveries: [] },
          dosages: [{ dosage: dosageFor(recipe3), snapshot }],
        },
      ],
    };
    const detailAfterRemove: NutritionProgramDetail = {
      program,
      weeks: detailWithThree.weeks.filter((entry) => entry.week.id !== week2Id),
    };
    const getDetail = vi
      .fn()
      .mockResolvedValueOnce(detailWithThree)
      .mockResolvedValue(detailAfterRemove);
    const removeWeek = vi.fn(async () => undefined);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail,
          removeWeek,
        },
        async () => [fertilizer],
      ),
      program.id,
    );

    await screen.findByRole("heading", { name: "Week nutrients — Week 1" });
    fireEvent.click(screen.getByRole("button", { name: "Select Week 2" }));
    await screen.findByRole("heading", { name: "Week nutrients — Week 2" });

    fireEvent.click(screen.getByRole("button", { name: "Manage Week 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete week" }));
    const removeDialog = await screen.findByRole("dialog", { name: "Remove week?" });
    fireEvent.click(within(removeDialog).getByRole("button", { name: "Remove week" }));

    await waitFor(() => {
      expect(removeWeek).toHaveBeenCalledWith(program.id, week2Id);
    });
    expect(await screen.findByRole("heading", { name: "Week nutrients — Week 3" })).toBeTruthy();
  });

  it("preserves selected week after adding another week", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const program = createNutritionProgram({ name: "Spring plan" }, domain);
    const week1Id = "00000000-0000-4000-8000-000000000011";
    const week5Id = "00000000-0000-4000-8000-000000000015";
    const week6Id = "00000000-0000-4000-8000-000000000016";
    const recipe1 = "00000000-0000-4000-8000-000000000012";
    const recipe5 = "00000000-0000-4000-8000-000000000016";
    const recipe6 = "00000000-0000-4000-8000-000000000017";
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
        snapshotOrigin: "USER_CREATION",
        quantity: 0,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: "L",
      },
      domain,
    );
    const dosage = createDosage(
      {
        recipeId: recipe1,
        fertilizerId: fertilizer.id,
        activeSnapshotId: snapshot.id,
        quantity: 0,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );
    const detailInitial: NutritionProgramDetail = {
      program,
      weeks: [
        {
          week: { id: week1Id, programId: program.id, label: "Week 1", sortOrder: 1 },
          recipe: { id: recipe1, weekId: week1Id, nutrientDeliveries: [] },
          dosages: [{ dosage, snapshot }],
        },
        {
          week: { id: week5Id, programId: program.id, label: "Week 5", sortOrder: 5 },
          recipe: { id: recipe5, weekId: week5Id, nutrientDeliveries: [] },
          dosages: [{ dosage: { ...dosage, recipeId: recipe5 }, snapshot }],
        },
      ],
    };
    const detailWithNewWeek: NutritionProgramDetail = {
      program,
      weeks: [
        ...detailInitial.weeks,
        {
          week: { id: week6Id, programId: program.id, label: "Week 6", sortOrder: 6 },
          recipe: { id: recipe6, weekId: week6Id, nutrientDeliveries: [] },
          dosages: [{ dosage: { ...dosage, recipeId: recipe6 }, snapshot }],
        },
      ],
    };
    const getDetail = vi
      .fn()
      .mockResolvedValueOnce(detailInitial)
      .mockResolvedValue(detailWithNewWeek);
    const newWeekEntry = detailWithNewWeek.weeks[2]!;
    const addWeek = vi.fn(async () => ({
      week: newWeekEntry.week,
      recipe: newWeekEntry.recipe,
    }));

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail,
          addWeek,
        },
        async () => [fertilizer],
      ),
      program.id,
    );

    await screen.findByRole("heading", { name: "Week nutrients — Week 1" });
    fireEvent.click(screen.getByRole("button", { name: "Select Week 5" }));
    await screen.findByRole("heading", { name: "Week nutrients — Week 5" });

    fireEvent.click(screen.getByRole("button", { name: "Add week" }));
    const addDialog = await screen.findByRole("dialog", { name: "Add week" });
    const weekLabelField = within(addDialog).getByRole("textbox");
    expect((weekLabelField as HTMLInputElement).value).toBe("Week 6");
    fireEvent.click(within(addDialog).getByRole("button", { name: "Save week" }));

    await waitFor(() => {
      expect(addWeek).toHaveBeenCalled();
    });
    expect(await screen.findByRole("heading", { name: "Week nutrients — Week 5" })).toBeTruthy();
  });

  it("keeps spreadsheet cell keyboard navigation after week selection controls", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const program = createNutritionProgram({ name: "Spring plan" }, domain);
    const week1Id = "00000000-0000-4000-8000-000000000011";
    const week2Id = "00000000-0000-4000-8000-000000000012";
    const recipe1 = "00000000-0000-4000-8000-000000000021";
    const recipe2 = "00000000-0000-4000-8000-000000000022";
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
        snapshotOrigin: "USER_CREATION",
        quantity: 1,
        quantityUnit: "G",
        referenceVolume: program.referenceVolume,
        referenceVolumeUnit: "L",
      },
      domain,
    );
    const dosageFor = (recipeId: string, quantity: number) =>
      createDosage(
        {
          recipeId,
          fertilizerId: fertilizer.id,
          activeSnapshotId: snapshot.id,
          quantity,
          quantityUnit: "G",
          sortOrder: 1,
        },
        domain,
      );
    const detail: NutritionProgramDetail = {
      program,
      weeks: [
        {
          week: { id: week1Id, programId: program.id, label: "Week 1", sortOrder: 1 },
          recipe: { id: recipe1, weekId: week1Id, nutrientDeliveries: [] },
          dosages: [{ dosage: dosageFor(recipe1, 1), snapshot }],
        },
        {
          week: { id: week2Id, programId: program.id, label: "Week 2", sortOrder: 2 },
          recipe: { id: recipe2, weekId: week2Id, nutrientDeliveries: [] },
          dosages: [{ dosage: dosageFor(recipe2, 2), snapshot }],
        },
      ],
    };

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      program.id,
    );

    const week1Cell = await screen.findByDisplayValue("1");
    fireEvent.keyDown(week1Cell, { key: "ArrowRight" });
    expect(document.activeElement).toBe(screen.getByDisplayValue("2"));
  });

  it("pre-fills Add week with the next sequential label", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByText("Calcium nitrate");
    fireEvent.click(screen.getByRole("button", { name: "Add week" }));
    const addDialog = await screen.findByRole("dialog", { name: "Add week" });
    expect((within(addDialog).getByRole("textbox") as HTMLInputElement).value).toBe("Week 2");
  });

  it("falls back to sortOrder default when week labels are custom", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const program = createNutritionProgram({ name: "Custom weeks" }, domain);
    const weekId = "00000000-0000-4000-8000-000000000011";
    const recipeId = "00000000-0000-4000-8000-000000000012";
    const dosage = createDosage(
      {
        recipeId,
        fertilizerId: fertilizer.id,
        activeSnapshotId: "00000000-0000-4000-8000-000000000014",
        quantity: 0,
        quantityUnit: "G",
        sortOrder: 1,
      },
      domain,
    );
    const composition = createFertilizerComposition(
      {
        fertilizerId: fertilizer.id,
        nutrientId: nitrogenNutrient.id,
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
        quantity: 0,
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
          week: { id: weekId, programId: program.id, label: "Transplant", sortOrder: 1 },
          recipe: { id: recipeId, weekId, nutrientDeliveries: [] },
          dosages: [{ dosage: { ...dosage, activeSnapshotId: snapshot.id }, snapshot }],
        },
      ],
    };

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
      ),
      program.id,
    );

    await screen.findByText("Transplant");
    fireEvent.click(screen.getByRole("button", { name: "Add week" }));
    const addDialog = await screen.findByRole("dialog", { name: "Add week" });
    expect((within(addDialog).getByRole("textbox") as HTMLInputElement).value).toBe("Week 2");
  });

  it("lets the user edit the suggested week label before saving", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildProgramDetail(fertilizer);
    const addWeek = vi.fn(async () => ({
      week: {
        id: "00000000-0000-4000-8000-000000000099",
        programId: detail.program.id,
        label: "Peak bloom",
        sortOrder: 2,
      },
      recipe: {
        id: "00000000-0000-4000-8000-000000000098",
        weekId: "00000000-0000-4000-8000-000000000099",
        nutrientDeliveries: [],
      },
    }));

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
          addWeek,
        },
        async () => [fertilizer],
      ),
      detail.program.id,
    );

    await screen.findByText("Calcium nitrate");
    fireEvent.click(screen.getByRole("button", { name: "Add week" }));
    const addDialog = await screen.findByRole("dialog", { name: "Add week" });
    const field = within(addDialog).getByRole("textbox");
    fireEvent.change(field, { target: { value: "Peak bloom" } });
    fireEvent.click(within(addDialog).getByRole("button", { name: "Save week" }));

    await waitFor(() => {
      expect(addWeek).toHaveBeenCalledWith(
        expect.objectContaining({
          label: "Peak bloom",
          sortOrder: 2,
        }),
      );
    });
  });

  it("adds fertilizer through the searchable dialog", async () => {
    const inProgram = createTestFertilizer({ name: "In program" }, domain);
    const addable = createTestFertilizer({ name: "Extra NPK" }, domain);
    const detail = buildProgramDetail(inProgram);
    const addFertilizer = vi.fn(async () => ({ fertilizerId: addable.id, quantityUnit: "G" as const }));

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
          addFertilizer,
        },
        async () => [inProgram, addable],
      ),
      detail.program.id,
    );

    await screen.findByText("In program");
    fireEvent.click(screen.getByRole("button", { name: "Add fertilizer" }));
    const dialog = await screen.findByRole("dialog", { name: "Add fertilizer to program" });
    const combobox = within(dialog).getByRole("combobox", { name: "Fertilizer" });
    fireEvent.mouseDown(combobox);
    fireEvent.click(within(screen.getByRole("listbox")).getByText("Extra NPK"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));

    await waitFor(() => {
      expect(addFertilizer).toHaveBeenCalledWith(detail.program.id, addable.id);
    });
  });

  it("persists pasted dosage series across twelve weeks from the first column", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildTwelveWeekProgramDetail(fertilizer);
    const reviseApplication = vi.fn<DosageAppApi["reviseApplication"]>(
      async () =>
        ({}) as Awaited<ReturnType<DosageAppApi["reviseApplication"]>>,
    );
    const getDetail = vi.fn(async () => detail);

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail,
        },
        async () => [fertilizer],
        emptyFertilizerPricesApi,
        { ...emptyDosagesApi, reviseApplication },
      ),
      detail.program.id,
    );

    const weekInputs = (await screen.findAllByRole("spinbutton")).slice(1);
    fireEvent.paste(weekInputs[5]!, {
      clipboardData: {
        getData: () => SAMPLE_TWELVE_WEEK_SERIES,
      },
    });

    await waitFor(() => {
      expect(reviseApplication).toHaveBeenCalledTimes(12);
    });
    expect(reviseApplication).toHaveBeenNthCalledWith(1, expect.any(String), { quantity: 2.5 });
    expect(reviseApplication).toHaveBeenNthCalledWith(12, expect.any(String), { quantity: 2.8 });
    await waitFor(() => {
      expect(getDetail.mock.calls.length).toBeGreaterThan(1);
    });
  });

  it("ignores extra pasted values beyond week column count", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildTwelveWeekProgramDetail(fertilizer);
    const reviseApplication = vi.fn<DosageAppApi["reviseApplication"]>(
      async () =>
        ({}) as Awaited<ReturnType<DosageAppApi["reviseApplication"]>>,
    );

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
        emptyFertilizerPricesApi,
        { ...emptyDosagesApi, reviseApplication },
      ),
      detail.program.id,
    );

    const weekInputs = (await screen.findAllByRole("spinbutton")).slice(1);
    fireEvent.paste(weekInputs[0]!, {
      clipboardData: {
        getData: () => `${SAMPLE_TWELVE_WEEK_SERIES} 9.9 10.1`,
      },
    });

    await waitFor(() => {
      expect(reviseApplication).toHaveBeenCalledTimes(12);
    });
  });

  it("does not persist when pasted series contains an invalid token", async () => {
    const fertilizer = createTestFertilizer({ name: "Calcium nitrate" }, domain);
    const detail = buildTwelveWeekProgramDetail(fertilizer);
    const reviseApplication = vi.fn<DosageAppApi["reviseApplication"]>();

    renderPage(
      createServices(
        {
          ...emptyNutritionProgramsApi,
          getDetail: vi.fn(async () => detail),
        },
        async () => [fertilizer],
        emptyFertilizerPricesApi,
        { ...emptyDosagesApi, reviseApplication },
      ),
      detail.program.id,
    );

    const weekInputs = (await screen.findAllByRole("spinbutton")).slice(1);
    fireEvent.paste(weekInputs[0]!, {
      clipboardData: {
        getData: () => "2.5 -1 3",
      },
    });

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(reviseApplication).not.toHaveBeenCalled();
  });
});