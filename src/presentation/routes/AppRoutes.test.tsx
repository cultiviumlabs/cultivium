/** @vitest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AppServicesProvider } from "../context/AppServicesContext";
import {
  defaultStartupInfo,
  emptyDosagesApi,
  emptyFertilizerPricesApi,
  emptyLegacyMigrationApi,
  emptyLocalBackupApi,
  emptyNutritionFormulationApi,
  emptyNutritionProgramsApi,
} from "../test-helpers/default-app-services-extras";
import { appTheme } from "../theme/app-theme";
import { AppRoutes } from "./AppRoutes";

function renderAt(path: string) {
  render(
    <ThemeProvider theme={appTheme}>
      <MemoryRouter initialEntries={[path]}>
        <AppServicesProvider
          services={{
            nutrients: { list: vi.fn(async () => []) } as never,
            fertilizers: { list: vi.fn(async () => []) } as never,
            fertilizerCompositions: {} as never,
            dosages: emptyDosagesApi,
            nutritionPrograms: emptyNutritionProgramsApi,
            nutritionFormulation: emptyNutritionFormulationApi,
            fertilizerPrices: emptyFertilizerPricesApi,
            localBackup: emptyLocalBackupApi,
            legacyMigration: emptyLegacyMigrationApi,
            startup: defaultStartupInfo,
          }}
        >
          <AppRoutes />
        </AppServicesProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe("AppRoutes wizard routing", () => {
  it("loads the formulation wizard at /programs/wizard", async () => {
    renderAt("/programs/wizard");
    expect(
      await screen.findByRole("heading", { name: "Program formulation wizard" }),
    ).toBeTruthy();
  });

  it("does not treat wizard as a program id", async () => {
    renderAt("/programs/wizard");
    expect(screen.queryByRole("heading", { name: "Program details" })).toBeNull();
  });
});