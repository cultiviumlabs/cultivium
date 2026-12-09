/** @vitest-environment jsdom */
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { createNutrientAppApi } from "../../composition/create-nutrient-api";
import type { AppServices } from "../../composition/app-services";
import { InMemoryNutrientRepository } from "../../infrastructure/persistence/in-memory/in-memory-nutrient-repository";
import { createNutrientSeed } from "../../domain/nutrients";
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
import { NutrientsPage } from "./NutrientsPage";
import { NewNutrientPage } from "./NewNutrientPage";

afterEach(() => {
  cleanup();
});

function sequentialUuid(start = 100): () => string {
  let next = start;
  return () => {
    const hex = next.toString(16).padStart(12, "0");
    next += 1;
    return `00000000-0000-4000-8000-${hex}`;
  };
}

function buildServices(seed = createNutrientSeed({ createId: sequentialUuid() })): AppServices {
  const nutrientRepository = new InMemoryNutrientRepository({ initial: seed });
  const nutrients = createNutrientAppApi({
    repository: nutrientRepository,
    domain: { createId: sequentialUuid(), now: () => new Date("2026-12-07T12:00:00.000Z") },
  });
  const unused = async (): Promise<never> => {
    throw new Error("Unexpected call");
  };
  return {
    nutrients,
    fertilizers: {
      list: unused,
      get: unused,
      create: unused,
      update: unused,
      delete: unused,
      archive: unused,
      unarchive: unused,
      createWithCompositions: unused,
      updateWithCompositions: unused,
    },
    fertilizerCompositions: {
      listByFertilizer: unused,
      add: unused,
      update: unused,
      remove: unused,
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

function renderNewNutrient(services: AppServices) {
  return render(
    <ThemeProvider theme={appTheme}>
      <AppServicesProvider services={services}>
        <MemoryRouter initialEntries={["/nutrients/new"]}>
          <Routes>
            <Route path="/nutrients/new" element={<NewNutrientPage />} />
            <Route path="/nutrients" element={<NutrientsPage />} />
          </Routes>
        </MemoryRouter>
      </AppServicesProvider>
    </ThemeProvider>,
  );
}

describe("NewNutrientPage", () => {
  it("creates a nutrient and returns to the list with feedback", async () => {
    const services = buildServices([]);
    renderNewNutrient(services);

    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Boron" } });
    fireEvent.change(screen.getByLabelText(/^Chemical symbol/), { target: { value: "B" } });
    fireEvent.mouseDown(screen.getByRole("combobox", { name: /Category/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Micronutrient" }));
    fireEvent.click(screen.getByRole("button", { name: "Save nutrient" }));

    expect(await screen.findByRole("table", { name: "Nutrient library" })).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText('"Boron" was added to the library.')).toBeTruthy();
    });
    expect(screen.getByText("Boron")).toBeTruthy();
  });

  it("shows field errors for an unknown symbol", async () => {
    renderNewNutrient(buildServices());

    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Custom" } });
    fireEvent.change(screen.getByLabelText(/^Chemical symbol/), { target: { value: "Zz" } });
    fireEvent.click(screen.getByRole("button", { name: "Save nutrient" }));

    expect(await screen.findByText("Use a valid chemical symbol for an element.")).toBeTruthy();
  });
});