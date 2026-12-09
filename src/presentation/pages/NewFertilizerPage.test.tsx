/** @vitest-environment jsdom */
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { createNutrientSeed } from "../../domain/nutrients";
import { ApplicationError } from "../../application/shared/application-error";
import { FertilizerCompositionApplicationErrorCode } from "../../application/fertilizer-compositions/fertilizer-composition-errors";
import { resolveFertilizerCompositionDependencies } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { resolveFertilizerDependencies } from "../../domain/fertilizers/fertilizer";
import { createFertilizerAppApi } from "../../composition/create-fertilizer-api";
import { createFertilizerCompositionAppApi } from "../../composition/create-fertilizer-composition-api";
import { createNutrientAppApi } from "../../composition/create-nutrient-api";
import type { AppServices } from "../../composition/app-services";
import { InMemoryFertilizerCompositionRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { InMemoryFertilizerRegistrationRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-registration-repository";
import { InMemoryFertilizerRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import { InMemoryNutrientRepository } from "../../infrastructure/persistence/in-memory/in-memory-nutrient-repository";
import { createDosagePlanningUsageChecker } from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
import { emptyFertilizerDeletePersistenceDeps } from "../../application/fertilizers/fertilizer-delete-test-helpers";
import { InMemoryDosageRepository } from "../../infrastructure/persistence/in-memory/in-memory-p1-repositories";
import { createFertilizerReferenceChecker } from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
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
import { appTheme } from "../theme/app-theme";
import { FertilizersPage } from "./FertilizersPage";
import { NewFertilizerPage } from "./NewFertilizerPage";

afterEach(() => {
  cleanup();
});

function sequentialUuid(start = 1): () => string {
  let next = start;
  return () => {
    const hex = next.toString(16).padStart(12, "0");
    next += 1;
    return `00000000-0000-4000-8000-${hex}`;
  };
}

function LocationDisplay() {
  const location = useLocation();
  return (
    <>
      <div data-testid="location">{location.pathname}</div>
      <div data-testid="location-state">{JSON.stringify(location.state ?? null)}</div>
    </>
  );
}

function buildInMemoryServices(
  seedNutrients = createNutrientSeed({
    createId: sequentialUuid(),
    now: () => new Date("2026-12-07T12:00:00.000Z"),
  }),
) {
  const nutrientRepository = new InMemoryNutrientRepository({ initial: seedNutrients });
  const compositionRepository = new InMemoryFertilizerCompositionRepository();
  const deletePersistence = emptyFertilizerDeletePersistenceDeps();
  const { dosageRepository } = deletePersistence;
  const fertilizerRepository = new InMemoryFertilizerRepository({
    referenceChecker: createFertilizerReferenceChecker(
      compositionRepository,
      createDosagePlanningUsageChecker(dosageRepository),
    ),
  });
  const registration = new InMemoryFertilizerRegistrationRepository(
    fertilizerRepository,
    compositionRepository,
  );

  const fertilizers = createFertilizerAppApi({
    repository: fertilizerRepository,
    compositionRepository,
    nutrientRepository,
    registration,
    domain: resolveFertilizerDependencies({ createId: sequentialUuid(20) }),
    compositionDomain: resolveFertilizerCompositionDependencies({ createId: sequentialUuid(100) }),
    ...deletePersistence,
  });

  const nutrients = createNutrientAppApi({
    repository: nutrientRepository,
    domain: { now: () => new Date("2026-12-07T12:00:00.000Z") },
  });

  const emptyCrud = async (): Promise<never> => {
    throw new Error("Unexpected method call.");
  };

  const services: AppServices = {
    nutrients,
    fertilizers,
    fertilizerCompositions: createFertilizerCompositionAppApi({
      compositionRepository,
      fertilizerRepository,
      nutrientRepository,
      domain: resolveFertilizerCompositionDependencies({ createId: sequentialUuid(200) }),
    }),
    dosages: emptyDosagesApi,
    legacyMigration: emptyLegacyMigrationApi,
    localBackup: emptyLocalBackupApi,
    nutritionPrograms: emptyNutritionProgramsApi,
    nutritionFormulation: emptyNutritionFormulationApi,
    fertilizerPrices: emptyFertilizerPricesApi,
    startup: defaultStartupInfo,
  };

  return { services, fertilizerRepository, compositionRepository, nutrientRepository };
}

function renderFlow(services: AppServices, initialEntry = "/fertilizers/new") {
  return render(
    <ThemeProvider theme={appTheme}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppServicesProvider services={services}>
          <LocationDisplay />
          <Routes>
            <Route path="/fertilizers" element={<FertilizersPage />} />
            <Route path="/fertilizers/new" element={<NewFertilizerPage />} />
          </Routes>
        </AppServicesProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

function fieldLabel(pattern: RegExp | string) {
  return screen.getByLabelText(pattern);
}

function fillSolidPackage(grams = "1000") {
  fireEvent.change(fieldLabel(/^Package quantity/), { target: { value: grams } });
}

async function waitForNutrientGrid() {
  expect(await screen.findByRole("heading", { name: "Nutrients (% m/m)", level: 2 })).toBeTruthy();
}

function fillNutrientPercent(nutrientLabel: RegExp, value: string) {
  const label = screen.getByText(nutrientLabel);
  const row = label.closest("li");
  expect(row).toBeTruthy();
  const input = within(row as HTMLElement).getByLabelText("% m/m");
  fireEvent.change(input, { target: { value } });
}

describe("NewFertilizerPage", () => {
  it("renders fertilizer details and composition sections", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);

    expect(screen.getByRole("heading", { name: "Add fertilizer", level: 1 })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Fertilizer Details", level: 2 })).toBeTruthy();
    await waitForNutrientGrid();
    expect(screen.getByLabelText(/^Name/)).toBeTruthy();
    expect(screen.getByLabelText(/^Physical state/)).toBeTruthy();
  });

  it("requires a fertilizer name", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fillSolidPackage();
    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));
    expect(await screen.findByText("Fertilizer name is required.")).toBeTruthy();
  });

  it("rejects invalid liquid net weight", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fireEvent.mouseDown(fieldLabel(/^Physical state/));
    fireEvent.click(await screen.findByRole("option", { name: "Liquid" }));
    fireEvent.change(fieldLabel(/^Name/), { target: { value: "Liquid feed" } });
    fireEvent.change(fieldLabel(/^Package quantity/), { target: { value: "1000" } });
    fireEvent.change(fieldLabel(/^Net weight/), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));

    expect(
      (
        await screen.findAllByText("Net weight must be a finite number greater than zero (grams).")
      ).length,
    ).toBeGreaterThan(0);
  });

  it("loads nutrients and hides archived nutrients from the grid", async () => {
    const { services, nutrientRepository } = buildInMemoryServices();
    const zinc = (await nutrientRepository.list()).find((item) => item.symbol === "Zn");
    expect(zinc).toBeDefined();
    if (zinc !== undefined) {
      await nutrientRepository.replace({ ...zinc, isArchived: true });
    }

    renderFlow(services);
    await waitForNutrientGrid();
    expect(screen.queryByText(/\(Zn\)/)).toBeNull();
    expect(screen.getByText(/\(P\)/)).toBeTruthy();
  });

  it("rejects percent values above 100", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fillNutrientPercent(/Phosphorus \(P\)/, "150");
    fillSolidPackage();
    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));
    expect(
      (await screen.findAllByText("Percent values must be between 0 and 100.")).length,
    ).toBeGreaterThan(0);
  });

  it("saves fertilizer with nutrient percentages greater than zero only", async () => {
    const { services, fertilizerRepository, compositionRepository } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fireEvent.change(fieldLabel(/^Name/), { target: { value: "Custom blend" } });
    fillSolidPackage();
    fillNutrientPercent(/Phosphorus \(P\)/, "2.5");
    fillNutrientPercent(/Potassium \(K\)/, "0");
    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));

    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe("/fertilizers");
    });

    const fertilizers = await fertilizerRepository.list();
    const saved = fertilizers.find((item) => item.name === "Custom blend");
    expect(saved).toBeDefined();
    if (saved !== undefined) {
      const compositions = await compositionRepository.findByFertilizerId(saved.id);
      expect(compositions).toHaveLength(1);
      expect(compositions[0]?.declaredValue).toBe(2.5);
      expect(compositions[0]?.concentrationBase).toBe("PERCENT_MASS_MASS");
    }
  });

  it("allows saving a fertilizer without composition declarations", async () => {
    const { services, fertilizerRepository } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fireEvent.change(fieldLabel(/^Name/), { target: { value: "Empty product" } });
    fillSolidPackage();
    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));

    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe("/fertilizers");
    });
    expect((await fertilizerRepository.list()).some((item) => item.name === "Empty product")).toBe(
      true,
    );
  });

  it("preserves form data and blocks duplicate submissions when saving fails", async () => {
    const { services } = buildInMemoryServices();
    const createWithCompositions = vi
      .fn()
      .mockRejectedValueOnce(
        new ApplicationError(
          FertilizerCompositionApplicationErrorCode.PERSIST_CONFLICT,
          "Could not save the composition declaration.",
        ),
      )
      .mockImplementation(services.fertilizers.createWithCompositions);

    const failingServices: AppServices = {
      ...services,
      fertilizers: {
        ...services.fertilizers,
        createWithCompositions,
      },
    };

    renderFlow(failingServices);
    await waitForNutrientGrid();

    fireEvent.change(fieldLabel(/^Name/), { target: { value: "Retry product" } });
    fillSolidPackage();
    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(fieldLabel(/^Name/)).toHaveProperty("value", "Retry product");

    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));
    await waitFor(() => {
      expect(createWithCompositions).toHaveBeenCalledTimes(2);
    });
  });

  it("shows duplicate name errors on the name field", async () => {
    const { services } = buildInMemoryServices();
    await services.fertilizers.create({
      name: "Existing blend",
      packageQuantityValue: 1000,
      netWeightGrams: 1000,
    });
    renderFlow(services);
    await waitForNutrientGrid();

    fireEvent.change(fieldLabel(/^Name/), { target: { value: "existing blend" } });
    fillSolidPackage();
    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));

    expect(
      await screen.findByText("A fertilizer with the same name already exists."),
    ).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fieldLabel(/^Name/)).toHaveProperty("value", "existing blend");
  });

  it("navigates back to the listing when cancel is clicked", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fireEvent.click(screen.getByRole("link", { name: "Cancel" }));
    expect(screen.getByTestId("location").textContent).toBe("/fertilizers");
  });

  it("shows package unit review when physical state changes with a quantity entered", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fillSolidPackage("1000");
    fireEvent.mouseDown(fieldLabel(/^Physical state/));
    fireEvent.click(await screen.findByRole("option", { name: "Liquid" }));

    expect(
      await screen.findByText(/package unit changed from g to mL/i),
    ).toBeTruthy();
    expect(fieldLabel(/^Package quantity/)).toHaveProperty("value", "1000");
    expect(document.activeElement).toBe(fieldLabel(/^Package quantity/));
  });

  it("disables save and explains when the nutrient catalog fails to load", async () => {
    const { services } = buildInMemoryServices();
    const failingServices: AppServices = {
      ...services,
      nutrients: {
        ...services.nutrients,
        list: vi.fn().mockRejectedValue(new Error("Catalog unavailable")),
      },
    };

    renderFlow(failingServices);

    expect(await screen.findByText(/Catalog unavailable|Something went wrong/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save fertilizer" })).toHaveProperty("disabled", true);
    expect(
      screen.getByText(/Saving is unavailable until the nutrient catalog loads/i),
    ).toBeTruthy();
  });

  it("focuses the name field when submit validation fails on details", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fillSolidPackage();
    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));

    expect(await screen.findByText("Fertilizer name is required.")).toBeTruthy();
    expect(document.activeElement).toBe(fieldLabel(/^Name/));
  });

  it("focuses the nutrient percent field when composition validation fails", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fireEvent.change(fieldLabel(/^Name/), { target: { value: "Bad blend" } });
    fillSolidPackage();
    fillNutrientPercent(/Phosphorus \(P\)/, "150");
    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));

    expect(
      (await screen.findAllByText("Percent values must be between 0 and 100.")).length,
    ).toBeGreaterThan(0);

    const phosphorusLabel = screen.getByText(/Phosphorus \(P\)/);
    const row = phosphorusLabel.closest("li");
    expect(row).toBeTruthy();
    const percentInput = within(row as HTMLElement).getByLabelText("% m/m");
    expect(document.activeElement).toBe(percentInput);
  });

  it("shows primary macronutrients and a micronutrient disclosure with count", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    expect(screen.getByText(/Nitrogen \(N\)/)).toBeTruthy();
    expect(screen.getByText(/Phosphorus \(P\)/)).toBeTruthy();
    const disclosure = screen.getByRole("button", { name: /Micronutrients and other nutrients/i });
    expect(disclosure.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(disclosure);
    expect(screen.getByText(/Iron \(Fe\)/)).toBeTruthy();
  });

  it("preserves micronutrient values when collapsing the disclosure", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    const disclosure = screen.getByRole("button", {
      name: /Micronutrients and other nutrients/i,
    });
    fireEvent.click(disclosure);
    fillNutrientPercent(/Iron \(Fe\)/, "2");
    fireEvent.click(disclosure);
    fireEvent.click(disclosure);

    const ironRow = screen.getByText(/Iron \(Fe\)/).closest("li");
    expect(within(ironRow as HTMLElement).getByLabelText("% m/m")).toHaveProperty("value", "2");
  });

  it("describes solid package quantity in grams", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    expect(screen.getByText(/Solids use grams \(g\) for package quantity/i)).toBeTruthy();
    expect(screen.getByText(/Full package content in grams \(g\)/i)).toBeTruthy();
  });

  it("describes liquid package quantity in milliliters", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fireEvent.mouseDown(fieldLabel(/^Physical state/));
    fireEvent.click(await screen.findByRole("option", { name: "Liquid" }));

    expect(fieldLabel(/^Package quantity/).closest(".MuiFormControl-root")?.textContent).toMatch(
      /Fill volume of the package in milliliters/i,
    );
  });

  it("marks required detail fields and optional composition", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    expect((fieldLabel(/^Name/) as HTMLInputElement).required).toBe(true);
    expect((fieldLabel(/^Package quantity/) as HTMLInputElement).required).toBe(true);
    expect(screen.getByText(/Optional\. Enter mass\/mass percentages/i)).toBeTruthy();
    expect(screen.getByText(/Optional notes about this fertilizer/i)).toBeTruthy();
  });

  it("shows K chemical form guidance on the potassium row", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    expect(screen.getByText(/K or K₂O/i)).toBeTruthy();
  });

  it("shows P chemical form guidance and normalized preview", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    expect(screen.getByText(/P or P₂O₅/i)).toBeTruthy();
    fillNutrientPercent(/Phosphorus \(P\)/, "10");
    fireEvent.mouseDown(within(screen.getByText(/Phosphorus \(P\)/).closest("li") as HTMLElement).getByLabelText(
      /Chemical form/i,
    ));
    fireEvent.click(await screen.findByRole("option", { name: /P₂O₅/i }));
    expect(await screen.findByText(/^Normalized:/i)).toBeTruthy();
  });

  it("shows an informational warning when valid percentages sum above 100 but still saves", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fireEvent.change(fieldLabel(/^Name/), { target: { value: "High total blend" } });
    fillSolidPackage();
    fillNutrientPercent(/Nitrogen \(N\)/, "60");
    fillNutrientPercent(/Phosphorus \(P\)/, "50");

    expect(await screen.findByText(/add up to 110%/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save fertilizer" })).toHaveProperty("disabled", false);

    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));
    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe("/fertilizers");
    });
  });

  it("clears the sum warning when the total returns to 100 or below", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fillNutrientPercent(/Nitrogen \(N\)/, "60");
    fillNutrientPercent(/Phosphorus \(P\)/, "50");
    expect(await screen.findByText(/above 100%/i)).toBeTruthy();
    fillNutrientPercent(/Phosphorus \(P\)/, "40");
    expect(screen.queryByText(/above 100%/i)).toBeNull();
  });

  it("navigates with a success flash message after create", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    fireEvent.change(fieldLabel(/^Name/), { target: { value: "Flash blend" } });
    fillSolidPackage();
    fireEvent.click(screen.getByRole("button", { name: "Save fertilizer" }));

    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe("/fertilizers");
    });
    const navigationState = JSON.parse(
      screen.getByTestId("location-state").textContent ?? "null",
    ) as { flashMessage?: string };
    expect(navigationState.flashMessage).toBe('"Flash blend" was added to the library.');
  });
});

describe("FertilizersPage add action", () => {
  it("exposes sticky form actions on narrow viewports", async () => {
    const { services } = buildInMemoryServices();
    renderFlow(services);
    await waitForNutrientGrid();

    expect(document.querySelector('[aria-label="Form actions"]')).toBeTruthy();
  });

  it("exposes an Add fertilizer button that opens the creation form", async () => {
    const { services } = buildInMemoryServices();
    render(
      <ThemeProvider theme={appTheme}>
        <MemoryRouter initialEntries={["/fertilizers"]}>
          <AppServicesProvider services={services}>
            <LocationDisplay />
            <Routes>
              <Route path="/fertilizers" element={<FertilizersPage />} />
              <Route path="/fertilizers/new" element={<NewFertilizerPage />} />
            </Routes>
          </AppServicesProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );

    fireEvent.click(await screen.findByRole("link", { name: "Add fertilizer" }));
    expect(await screen.findByRole("heading", { name: "Add fertilizer", level: 1 })).toBeTruthy();
    expect(screen.getByTestId("location").textContent).toBe("/fertilizers/new");
  });
});