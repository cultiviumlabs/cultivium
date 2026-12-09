/** @vitest-environment jsdom */
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppServices } from "../../composition/app-services";
import type { NutrientAppApi } from "../../composition/create-nutrient-api";
import { NutrientErrorCode, type Nutrient } from "../../domain/nutrients";
import { DomainError } from "../../domain/shared/domain-error";
import { AppServicesProvider } from "../context/AppServicesContext";
import {
  defaultStartupInfo,
  emptyDosagesApi,
  emptyLegacyMigrationApi,
  emptyLocalBackupApi,
  emptyFertilizerPricesApi,
  emptyNutritionFormulationApi,
  emptyNutritionProgramsApi,
} from "../test-helpers/default-app-services-extras";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import { appTheme } from "../theme/app-theme";
import { NutrientsPage } from "./NutrientsPage";

afterEach(() => {
  cleanup();
});

async function unusedApiMethod(): Promise<never> {
  throw new Error("Unexpected NutrientAppApi method call.");
}

function createEmptyServiceApi(): {
  list: typeof unusedApiMethod;
  get: typeof unusedApiMethod;
  create: typeof unusedApiMethod;
  update: typeof unusedApiMethod;
  delete: typeof unusedApiMethod;
} {
  return {
    list: unusedApiMethod,
    get: unusedApiMethod,
    create: unusedApiMethod,
    update: unusedApiMethod,
    delete: unusedApiMethod,
  };
}

function createServices(list: NutrientAppApi["list"]): AppServices {
  const empty = createEmptyServiceApi();
  return {
    nutrients: {
      list,
      get: unusedApiMethod,
      create: unusedApiMethod,
      update: unusedApiMethod,
      archive: unusedApiMethod,
      unarchive: unusedApiMethod,
      delete: unusedApiMethod,
    },
    fertilizers: {
      ...empty,
      archive: unusedApiMethod,
      unarchive: unusedApiMethod,
      createWithCompositions: unusedApiMethod,
      updateWithCompositions: unusedApiMethod,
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

function renderPage(list: NutrientAppApi["list"]) {
  return render(
    <ThemeProvider theme={appTheme}>
      <MemoryRouter>
        <AppServicesProvider services={createServices(list)}>
          <NutrientsPage />
        </AppServicesProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

function makeNutrient(overrides: Partial<Nutrient> & Pick<Nutrient, "id" | "name" | "symbol">): Nutrient {
  return {
    category: "macronutriente",
    atomicMass: 14.007,
    isArchived: false,
    createdAt: "2026-12-07T12:00:00.000Z",
    updatedAt: "2026-12-07T12:00:00.000Z",
    ...overrides,
  };
}

const sampleNutrients: readonly Nutrient[] = [
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000001",
    name: "Nitrogen",
    symbol: "N",
    category: "macronutriente",
    atomicMass: 14.007,
  }),
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000002",
    name: "Iron",
    symbol: "Fe",
    category: "micronutriente",
    atomicMass: 55.845,
  }),
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000003",
    name: "Zinc",
    symbol: "Zn",
    category: "micronutriente",
    atomicMass: 65.38,
    isArchived: true,
  }),
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000004",
    name: "Silicon",
    symbol: "Si",
    category: "benéfico",
    atomicMass: 28.085,
  }),
  makeNutrient({
    id: "00000000-0000-4000-8000-000000000005",
    name: "Fósforo",
    symbol: "Px",
    category: "macronutriente",
    atomicMass: 30.973761998,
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

describe("NutrientsPage", () => {
  it("shows a loading state and then presents the nutrients", async () => {
    const pending = deferred<readonly Nutrient[]>();
    const list = vi.fn(() => pending.promise);

    renderPage(list);

    expect(screen.getByRole("progressbar", { name: "Loading nutrients" })).toBeTruthy();
    expect(screen.getByText("Loading nutrients…")).toBeTruthy();
    expect(screen.queryByRole("table", { name: "Nutrient library" })).toBeNull();

    pending.resolve(sampleNutrients);

    expect(await screen.findByRole("table", { name: "Nutrient library" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Symbol" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Category" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Atomic Mass (g/mol)" })).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Status" })).toBeTruthy();
    expect(screen.getByText("Nitrogen")).toBeTruthy();
    expect(screen.getByText("N")).toBeTruthy();
    expect(screen.getAllByText("Macronutrient").length).toBeGreaterThan(0);
    expect(screen.getByText("14.007")).toBeTruthy();
    expect(screen.getByText("Iron")).toBeTruthy();
    expect(screen.getByText("Zinc")).toBeTruthy();
    expect(screen.getByText("Silicon")).toBeTruthy();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it("filters the loaded list by name", async () => {
    renderPage(vi.fn(async () => sampleNutrients));

    await screen.findByText("Nitrogen");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "Zinc" } });

    await waitFor(() => {
      expect(rowNames()).toEqual(["Zinc"]);
    });
    expect(screen.queryByText("Nitrogen")).toBeNull();
    expect(screen.queryByText("Iron")).toBeNull();
    expect(screen.getByText("1 of 5 nutrients")).toBeTruthy();
  });

  it("filters the loaded list by symbol regardless of case", async () => {
    renderPage(vi.fn(async () => sampleNutrients));

    await screen.findByText("Nitrogen");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "fe" } });

    await waitFor(() => {
      expect(rowNames()).toEqual(["Iron"]);
    });
    expect(screen.getByText("Fe")).toBeTruthy();
    expect(screen.queryByText("Zinc")).toBeNull();
  });

  it("matches names without distinguishing accents or letter case", async () => {
    renderPage(vi.fn(async () => sampleNutrients));

    await screen.findByText("Fósforo");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "FOSFORO" } });

    await waitFor(() => {
      expect(rowNames()).toEqual(["Fósforo"]);
    });
    expect(screen.queryByText("Nitrogen")).toBeNull();
  });

  it("collapses consecutive spaces in the search query", async () => {
    renderPage(vi.fn(async () => sampleNutrients));

    await screen.findByText("Nitrogen");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "  nitrogen  " } });

    await waitFor(() => {
      expect(rowNames()).toEqual(["Nitrogen"]);
    });
  });

  it("filters the loaded list by category", async () => {
    renderPage(vi.fn(async () => sampleNutrients));

    await screen.findByText("Nitrogen");
    fireEvent.mouseDown(screen.getByLabelText("Category"));
    fireEvent.click(await screen.findByRole("option", { name: "Micronutrient" }));

    await waitFor(() => {
      expect(rowNames()).toEqual(["Iron", "Zinc"]);
    });
    expect(screen.queryByText("Nitrogen")).toBeNull();
    expect(screen.queryByText("Silicon")).toBeNull();
    expect(screen.getByText("2 of 5 nutrients")).toBeTruthy();
  });

  it("shows archived nutrients together with active ones", async () => {
    renderPage(vi.fn(async () => sampleNutrients));

    await screen.findByText("Zinc");
    fireEvent.mouseDown(screen.getByLabelText("Status"));
    fireEvent.click(await screen.findByRole("option", { name: "All nutrients" }));

    await waitFor(() => {
      expect(screen.getByText("Archived")).toBeTruthy();
    });
    expect(screen.getAllByText("Active")).toHaveLength(4);
    expect(rowNames()).toEqual(["Fósforo", "Nitrogen", "Iron", "Zinc", "Silicon"]);
  });

  it("archives a nutrient from the list", async () => {
    const ironId = "00000000-0000-4000-8000-000000000002";
    const archive = vi.fn(async () => makeNutrient({ id: ironId, name: "Iron", symbol: "Fe" }));
    const list = vi.fn(async () => sampleNutrients);
    render(
      <ThemeProvider theme={appTheme}>
        <MemoryRouter>
          <AppServicesProvider
            services={{
              ...createServices(list),
              nutrients: {
                ...createServices(list).nutrients,
                archive,
                unarchive: unusedApiMethod,
              },
            }}
          >
            <NutrientsPage />
          </AppServicesProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );

    await screen.findByText("Iron");
    fireEvent.click(screen.getByRole("button", { name: "Archive Iron" }));
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));

    await waitFor(() => {
      expect(archive).toHaveBeenCalledWith(ironId);
    });
  });

  it("shows an empty state when no nutrients are registered", async () => {
    renderPage(vi.fn(async () => []));

    expect(await screen.findByRole("status")).toBeTruthy();
    expect(screen.getByText("No nutrients are registered yet.")).toBeTruthy();
    expect(screen.queryByRole("table", { name: "Nutrient library" })).toBeNull();
  });

  it("shows the English user-facing message when loading fails", async () => {
    const failure = new DomainError(
      NutrientErrorCode.NAME_REQUIRED,
      "Nutrient name is required.",
    );
    renderPage(vi.fn(async () => {
      throw failure;
    }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(getUserFacingErrorMessage(failure));
    expect(alert.textContent).toBe("Nutrient name is required.");
    expect(alert.textContent).not.toContain("obrigatório");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});
