/** @vitest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AppServicesProvider } from "../context/AppServicesContext";
import { appTheme } from "../theme/app-theme";
import {
  defaultStartupInfo,
  emptyNutritionFormulationApi,
  emptyNutritionProgramsApi,
} from "../test-helpers/default-app-services-extras";
import { NutritionProgramsPage } from "./NutritionProgramsPage";

describe("NutritionProgramsPage", () => {
  it("renders empty state", async () => {
    render(
      <ThemeProvider theme={appTheme}>
        <MemoryRouter>
          <AppServicesProvider
            services={{
              nutrients: {} as never,
              fertilizers: {} as never,
              fertilizerCompositions: {} as never,
              dosages: { add: vi.fn(), reviseApplication: vi.fn() },
              nutritionPrograms: {
                ...emptyNutritionProgramsApi,
                list: vi.fn(async () => []),
                create: vi.fn(),
                getDetail: vi.fn(),
                addWeek: vi.fn(),
              },
              nutritionFormulation: emptyNutritionFormulationApi,
              fertilizerPrices: {} as never,
              localBackup: {} as never,
              legacyMigration: { confirmPending: vi.fn() },
              startup: defaultStartupInfo,
            }}
          >
            <NutritionProgramsPage />
          </AppServicesProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Nutrition programs" })).toBeTruthy();
    expect(await screen.findByText("No programs yet")).toBeTruthy();
  });
});