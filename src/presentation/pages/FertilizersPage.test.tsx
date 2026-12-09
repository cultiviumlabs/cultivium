/** @vitest-environment jsdom */
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { AppServices } from "../../composition/app-services";
import type { FertilizerAppApi } from "../../composition/create-fertilizer-api";
import type { NutrientAppApi } from "../../composition/create-nutrient-api";
import { FertilizerErrorCode, type Fertilizer } from "../../domain/fertilizers/fertilizer";
import { DomainError } from "../../domain/shared/domain-error";
import { AppServicesProvider } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import { AppShell } from "../layout/AppShell";
import { AppRoutes } from "../routes/AppRoutes";
import {
  defaultStartupInfo,
  emptyDosagesApi,
  emptyLegacyMigrationApi,
  emptyLocalBackupApi,
  emptyFertilizerPricesApi,
  emptyNutritionFormulationApi,
  emptyNutritionProgramsApi,
} from "../test-helpers/default-app-services-extras";
import { appTheme } from "../theme/app-theme";
import { FertilizersPage } from "./FertilizersPage";

afterEach(() => {
  cleanup();
});

async function unusedApiMethod(): Promise<never> {
  throw new Error("Unexpected API method call.");
}

function createEmptyNutrientApi(): NutrientAppApi {
  return {
    list: unusedApiMethod,
    get: unusedApiMethod,
    create: unusedApiMethod,
    update: unusedApiMethod,
    archive: unusedApiMethod,
    unarchive: unusedApiMethod,
    delete: unusedApiMethod,
  };
}

function createServices(list: FertilizerAppApi["list"]): AppServices {
  return {
    nutrients: createEmptyNutrientApi(),
    fertilizers: {
      list,
      get: unusedApiMethod,
      create: unusedApiMethod,
      createWithCompositions: unusedApiMethod,
      update: unusedApiMethod,
      updateWithCompositions: unusedApiMethod,
      archive: unusedApiMethod,
      unarchive: unusedApiMethod,
      delete: unusedApiMethod,
    },
    fertilizerCompositions: {
      listByFertilizer: unusedApiMethod,
      add: unusedApiMethod,
      update: unusedApiMethod,
      remove: unusedApiMethod,
    },
    dosages: emptyDosagesApi,
    legacyMigration: emptyLegacyMigrationApi,
    localBackup: emptyLocalBackupApi,
    nutritionPrograms: emptyNutritionProgramsApi,
    nutritionFormulation: emptyNutritionFormulationApi,
    fertilizerPrices: emptyFertilizerPricesApi,
    startup: defaultStartupInfo,
  };
}

function makeFertilizer(
  overrides: Partial<Fertilizer> & Pick<Fertilizer, "id" | "name">,
): Fertilizer {
  return {
    physicalState: "SOLID",
    physicalPropertiesStatus: "COMPLETE",
    packageQuantityValue: 1000,
    packageQuantityUnit: "G",
    netWeightGrams: 1000,
    isArchived: false,
    createdAt: "2026-12-07T12:00:00.000Z",
    updatedAt: "2026-12-07T12:00:00.000Z",
    ...overrides,
  };
}

const sampleFertilizers: readonly Fertilizer[] = [
  makeFertilizer({
    id: "00000000-0000-4000-8000-000000000001",
    name: "Calcium Nitrate",
    description: "Water-soluble calcium and nitrogen source",
    physicalState: "LIQUID",
    packageQuantityValue: 1000,
    packageQuantityUnit: "ML",
    netWeightGrams: 1600,
  }),
  makeFertilizer({
    id: "00000000-0000-4000-8000-000000000002",
    name: "Potassium Sulfate",
  }),
  makeFertilizer({
    id: "00000000-0000-4000-8000-000000000003",
    name: "Legacy MAP",
    isArchived: true,
    physicalPropertiesStatus: "NEEDS_REGISTRATION",
    physicalState: "LIQUID",
    packageQuantityValue: undefined,
    packageQuantityUnit: undefined,
    netWeightGrams: undefined,
  }),
  makeFertilizer({
    id: "00000000-0000-4000-8000-000000000004",
    name: "Fósforo Líquido",
    description: "Concentrated phosphorus fertilizer",
  }),
];

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function rowNames(): string[] {
  return screen.getAllByRole("row").slice(1).map((row) => {
    const nameCell = row.querySelector("td");
    return nameCell?.textContent ?? "";
  });
}

function renderPage(list: FertilizerAppApi["list"]) {
  return render(
    <ThemeProvider theme={appTheme}>
      <MemoryRouter>
        <AppServicesProvider services={createServices(list)}>
          <FertilizersPage />
        </AppServicesProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

async function chooseStatusFilter(label: string) {
  fireEvent.mouseDown(screen.getByLabelText("Status"));
  fireEvent.click(await screen.findByRole("option", { name: label }));
}

describe("FertilizersPage", () => {
  it("renders the fertilizers page heading", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));
    expect(screen.getByRole("heading", { name: "Fertilizers", level: 1 })).toBeTruthy();
    await screen.findByRole("table", { name: "Fertilizer library" });
  });

  it("describes cascade impact in the delete confirmation dialog", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));
    await screen.findByText("Calcium Nitrate");
    fireEvent.click(screen.getByRole("button", { name: "Delete Calcium Nitrate" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(
      screen.getByText(
        /Composition declarations, price history, program dosages, and dosage snapshots for this product will be removed/i,
      ),
    ).toBeTruthy();
  });

  it("shows a loading state and then presents the fertilizers", async () => {
    const pending = deferred<readonly Fertilizer[]>();
    const list = vi.fn(() => pending.promise);

    renderPage(list);

    expect(screen.getByRole("progressbar", { name: "Loading fertilizers" })).toBeTruthy();
    expect(screen.getByText("Loading fertilizers…")).toBeTruthy();
    expect(screen.queryByText("No fertilizers are registered yet.")).toBeNull();
    expect(screen.queryByRole("table", { name: "Fertilizer library" })).toBeNull();

    pending.resolve(sampleFertilizers);

    expect(await screen.findByRole("table", { name: "Fertilizer library" })).toBeTruthy();
    expect(screen.getByText("Calcium Nitrate")).toBeTruthy();
    expect(screen.getByText("Water-soluble calcium and nitrogen source")).toBeTruthy();
    expect(screen.getByText("1600 g/L")).toBeTruthy();
    expect(rowNames()).toHaveLength(3);

    await chooseStatusFilter("All fertilizers");
    expect(await screen.findByText("Package details incomplete")).toBeTruthy();
    expect(screen.getByText("Archived")).toBeTruthy();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it("omits derived density for solid fertilizers", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));

    await screen.findByText("Potassium Sulfate");
    const potassiumRow = screen.getByText("Potassium Sulfate").closest("tr");
    expect(potassiumRow?.textContent).not.toContain("g/L");
  });

  it("filters the loaded list by name while typing", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));

    await screen.findByText("Calcium Nitrate");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "Potassium" } });

    await waitFor(() => {
      expect(rowNames()).toEqual(["Potassium Sulfate"]);
    });
    expect(screen.getByText("1 of 4 fertilizers")).toBeTruthy();
  });

  it("matches names without distinguishing accents or letter case", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));

    await screen.findByText("Fósforo Líquido");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "fosforo" } });

    await waitFor(() => {
      expect(rowNames()).toEqual(["Fósforo Líquido"]);
    });
  });

  it("trims the search query before filtering", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));

    await screen.findByText("Calcium Nitrate");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "  calcium  " } });

    await waitFor(() => {
      expect(rowNames()).toEqual(["Calcium Nitrate"]);
    });
  });

  it("starts with active fertilizers and filters archived records", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));

    await screen.findByText("Calcium Nitrate");
    expect(rowNames()).toEqual([
      "Calcium Nitrate",
      "Fósforo Líquido",
      "Potassium Sulfate",
    ]);
    expect(screen.queryByText("Legacy MAP")).toBeNull();
  });

  it("shows archived fertilizers when the archived filter is selected", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));

    await screen.findByText("Calcium Nitrate");
    await chooseStatusFilter("Archived fertilizers");

    await waitFor(() => {
      expect(rowNames()).toEqual(["Legacy MAP"]);
    });
  });

  it("shows all fertilizers when the all filter is selected", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));

    await screen.findByText("Calcium Nitrate");
    await chooseStatusFilter("All fertilizers");

    await waitFor(() => {
      expect(rowNames()).toEqual([
        "Calcium Nitrate",
        "Fósforo Líquido",
        "Legacy MAP",
        "Potassium Sulfate",
      ]);
    });
    expect(screen.getByText("4 fertilizers")).toBeTruthy();
  });

  it("shows an empty state when no fertilizers are registered", async () => {
    renderPage(vi.fn(async () => []));

    expect(await screen.findByRole("status")).toBeTruthy();
    expect(screen.getByText("No fertilizers are registered yet.")).toBeTruthy();
    expect(screen.queryByRole("table", { name: "Fertilizer library" })).toBeNull();
  });

  it("shows a message when the search has no results", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));

    await screen.findByText("Calcium Nitrate");
    await chooseStatusFilter("All fertilizers");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "Missing product" } });

    expect(
      await screen.findByText("No fertilizers match your search."),
    ).toBeTruthy();
    expect(screen.queryByRole("table", { name: "Fertilizer library" })).toBeNull();
  });

  it("shows a message when the active filter has no matching fertilizers", async () => {
    const archivedOnly = sampleFertilizers.filter((item) => item.isArchived);
    renderPage(vi.fn(async () => archivedOnly));

    expect(await screen.findByText("No active fertilizers are registered.")).toBeTruthy();
    expect(screen.queryByRole("table", { name: "Fertilizer library" })).toBeNull();
  });

  it("shows a message when the archived filter has no matching fertilizers", async () => {
    const activeOnly = sampleFertilizers.filter((item) => !item.isArchived);
    renderPage(vi.fn(async () => activeOnly));

    await screen.findByText("Calcium Nitrate");
    await chooseStatusFilter("Archived fertilizers");

    expect(await screen.findByText("No archived fertilizers are registered.")).toBeTruthy();
    expect(screen.queryByRole("table", { name: "Fertilizer library" })).toBeNull();
  });

  it("shows the English user-facing message when loading fails", async () => {
    const failure = new DomainError(
      FertilizerErrorCode.NAME_REQUIRED,
      "Fertilizer name is required.",
    );
    renderPage(vi.fn(async () => {
      throw failure;
    }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(getUserFacingErrorMessage(failure));
    expect(alert.textContent).toBe("Fertilizer name is required.");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("reloads fertilizers when the user chooses try again", async () => {
    const failure = new DomainError(
      FertilizerErrorCode.NAME_REQUIRED,
      "Fertilizer name is required.",
    );
    const list = vi
      .fn()
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce(sampleFertilizers);

    renderPage(list);

    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("table", { name: "Fertilizer library" })).toBeTruthy();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("serves the fertilizers route and highlights navigation", async () => {
    render(
      <ThemeProvider theme={appTheme}>
        <MemoryRouter initialEntries={["/fertilizers"]}>
          <AppServicesProvider services={createServices(vi.fn(async () => sampleFertilizers))}>
            <AppRoutes />
          </AppServicesProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Fertilizers", level: 1 })).toBeTruthy();
    const activeNav = document.querySelector('[aria-current="page"]');
    expect(activeNav?.textContent).toContain("Fertilizers");
  });

  it("keeps search and archive filters in sync without stale rows", async () => {
    renderPage(vi.fn(async () => sampleFertilizers));

    await screen.findByText("Calcium Nitrate");
    await chooseStatusFilter("All fertilizers");
    await screen.findByText("Legacy MAP");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "Legacy" } });

    await waitFor(() => {
      expect(rowNames()).toEqual(["Legacy MAP"]);
    });

    await chooseStatusFilter("Active fertilizers");

    await waitFor(() => {
      expect(
        screen.getByText("No fertilizers match the current search and archive filter."),
      ).toBeTruthy();
    });
    expect(screen.queryByText("Legacy MAP")).toBeNull();
  });
});

describe("FertilizersPage navigation shell", () => {
  it("highlights fertilizers in the main navigation for the route", async () => {
    render(
      <ThemeProvider theme={appTheme}>
        <MemoryRouter initialEntries={["/fertilizers"]}>
          <AppServicesProvider services={createServices(vi.fn(async () => []))}>
            <AppShell>
              <Routes>
                <Route path="/fertilizers" element={<FertilizersPage />} />
              </Routes>
            </AppShell>
          </AppServicesProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );

    await screen.findByRole("heading", { name: "Fertilizers", level: 1 });
    const activeNav = document.querySelector('[aria-current="page"]');
    expect(activeNav?.textContent).toContain("Fertilizers");
  });
});