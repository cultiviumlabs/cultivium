/** @vitest-environment jsdom */
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { createFertilizerAppApi } from "../../composition/create-fertilizer-api";
import { createFertilizerCompositionAppApi } from "../../composition/create-fertilizer-composition-api";
import { createNutrientAppApi } from "../../composition/create-nutrient-api";
import { resolveFertilizerCompositionDependencies } from "../../domain/fertilizer-compositions/fertilizer-composition";
import { resolveFertilizerDependencies } from "../../domain/fertilizers/fertilizer";
import { DEFAULT_SOLID_PACKAGE } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { createNutrientSeed } from "../../domain/nutrients";
import { InMemoryFertilizerCompositionRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-composition-repository";
import { InMemoryFertilizerRegistrationRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-registration-repository";
import { InMemoryFertilizerRepository } from "../../infrastructure/persistence/in-memory/in-memory-fertilizer-repository";
import { InMemoryNutrientRepository } from "../../infrastructure/persistence/in-memory/in-memory-nutrient-repository";
import { createDosagePlanningUsageChecker } from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
import { emptyFertilizerDeletePersistenceDeps } from "../../application/fertilizers/fertilizer-delete-test-helpers";
import { createFertilizerReferenceChecker } from "../../infrastructure/persistence/in-memory/compose-reference-checkers";
import type { AppServices } from "../../composition/app-services";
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
import { EditFertilizerPage } from "./EditFertilizerPage";
import { FertilizersPage } from "./FertilizersPage";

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
  return <div data-testid="location">{location.pathname}</div>;
}

function fieldLabel(label: RegExp | string) {
  return screen.getByLabelText(label) as HTMLInputElement;
}

function fillNutrientPercent(nutrientLabel: RegExp, value: string) {
  const label = screen.getByText(nutrientLabel);
  const row = label.closest("li");
  expect(row).toBeTruthy();
  const input = within(row as HTMLElement).getByLabelText("% m/m");
  fireEvent.change(input, { target: { value } });
}

function buildServices(seedNutrients = createNutrientSeed({ createId: sequentialUuid() })) {
  const phosphorus = seedNutrients.find((item) => item.symbol === "P")!;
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

  const services: AppServices = {
    nutrients: createNutrientAppApi({
      repository: nutrientRepository,
      domain: { now: () => new Date("2026-12-07T12:00:00.000Z") },
    }),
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

  return { services, fertilizers, phosphorus };
}

function renderEdit(path: string, services: AppServices) {
  return render(
    <ThemeProvider theme={appTheme}>
      <MemoryRouter initialEntries={[path]}>
        <AppServicesProvider services={services}>
          <LocationDisplay />
          <Routes>
            <Route path="/fertilizers" element={<FertilizersPage />} />
            <Route path="/fertilizers/:id/edit" element={<EditFertilizerPage />} />
          </Routes>
        </AppServicesProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe("EditFertilizerPage", () => {
  it("loads fertilizer details and composition declarations", async () => {
    const { services, fertilizers, phosphorus } = buildServices();
    const created = await fertilizers.createWithCompositions({
      ...DEFAULT_SOLID_PACKAGE,
      name: "Loaded blend",
      compositions: [
        {
          nutrientId: phosphorus.id,
          declaredValue: 4,
          concentrationBase: "PERCENT_MASS_MASS",
          chemicalForm: "P",
        },
      ],
    });

    renderEdit(`/fertilizers/${created.fertilizer.id}/edit`, services);

    expect(await screen.findByRole("heading", { name: "Edit fertilizer" })).toBeTruthy();
    expect(fieldLabel(/^Name/)).toHaveProperty("value", "Loaded blend");
    const phosphorusRow = screen.getByText(/Phosphorus \(P\)/).closest("li");
    expect(within(phosphorusRow as HTMLElement).getByLabelText("% m/m")).toHaveProperty(
      "value",
      "4",
    );
  });

  it("shows not found state for an unknown fertilizer id", async () => {
    const { services } = buildServices();
    renderEdit("/fertilizers/00000000-0000-4000-8000-000000000001/edit", services);

    expect(await screen.findByText(/was not found/i)).toBeTruthy();
  });

  it("updates fertilizer details and returns to the listing", async () => {
    const { services, fertilizers } = buildServices();
    const created = await fertilizers.createWithCompositions({
      ...DEFAULT_SOLID_PACKAGE,
      name: "Before edit",
      compositions: [],
    });

    renderEdit(`/fertilizers/${created.fertilizer.id}/edit`, services);
    await screen.findByRole("heading", { name: "Edit fertilizer" });

    fireEvent.change(fieldLabel(/^Name/), { target: { value: "After edit" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe("/fertilizers");
    });
    expect(await screen.findByText("After edit")).toBeTruthy();
  });

  it("focuses the name field when submit validation fails", async () => {
    const { services, fertilizers } = buildServices();
    const created = await fertilizers.createWithCompositions({
      ...DEFAULT_SOLID_PACKAGE,
      name: "Focus edit",
      compositions: [],
    });

    renderEdit(`/fertilizers/${created.fertilizer.id}/edit`, services);
    await screen.findByRole("heading", { name: "Edit fertilizer" });

    fireEvent.change(fieldLabel(/^Name/), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Fertilizer name is required.")).toBeTruthy();
    expect(document.activeElement).toBe(fieldLabel(/^Name/));
  });

  it("rejects duplicate names and keeps form data", async () => {
    const { services, fertilizers } = buildServices();
    await fertilizers.createWithCompositions({ ...DEFAULT_SOLID_PACKAGE, name: "Existing name", compositions: [] });
    const created = await fertilizers.createWithCompositions({
      ...DEFAULT_SOLID_PACKAGE,
      name: "Editable name",
      compositions: [],
    });

    renderEdit(`/fertilizers/${created.fertilizer.id}/edit`, services);
    await screen.findByRole("heading", { name: "Edit fertilizer" });

    fireEvent.change(fieldLabel(/^Name/), { target: { value: "Existing name" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText("A fertilizer with the same name already exists."),
    ).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fieldLabel(/^Name/)).toHaveProperty("value", "Existing name");
  });

  it("matches create flow nutrient grouping on edit", async () => {
    const { services, fertilizers } = buildServices();
    const created = await fertilizers.createWithCompositions({
      ...DEFAULT_SOLID_PACKAGE,
      name: "Grouped edit",
      compositions: [],
    });

    renderEdit(`/fertilizers/${created.fertilizer.id}/edit`, services);
    await screen.findByRole("heading", { name: "Nutrients (% m/m)", level: 2 });

    expect(screen.getByText(/Phosphorus \(P\)/)).toBeTruthy();
    const disclosure = screen.getByRole("button", { name: /Micronutrients and other nutrients/i });
    expect(disclosure.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText(/Solids use grams \(g\) for package quantity/i)).toBeTruthy();
  });

  it("adds a composition declaration while editing", async () => {
    const { services, fertilizers } = buildServices();
    const created = await fertilizers.createWithCompositions({
      ...DEFAULT_SOLID_PACKAGE,
      name: "With compositions",
      compositions: [],
    });

    renderEdit(`/fertilizers/${created.fertilizer.id}/edit`, services);
    await screen.findByRole("heading", { name: "Nutrients (% m/m)", level: 2 });

    fillNutrientPercent(/Phosphorus \(P\)/, "3");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(screen.getByTestId("location").textContent).toBe("/fertilizers");
    });
  });
});