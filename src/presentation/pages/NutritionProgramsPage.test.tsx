/** @vitest-environment jsdom */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { NutritionProgramAppApi } from "../../composition/create-nutrition-program-api";
import type { NutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { AppServicesProvider } from "../context/AppServicesContext";
import { appTheme } from "../theme/app-theme";
import {
  defaultStartupInfo,
  emptyNutritionFormulationApi,
  emptyNutritionProgramsApi,
} from "../test-helpers/default-app-services-extras";
import { NutritionProgramsPage } from "./NutritionProgramsPage";

const sampleProgram = (id: string, name: string): NutritionProgram => ({
  id,
  name,
  referenceVolume: 100,
  referenceVolumeUnit: "L",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

function renderPage(
  programs: NutritionProgram[],
  deleteImpl?: NutritionProgramAppApi["delete"],
) {
  const list: NutritionProgramAppApi["list"] = vi.fn(async () => [...programs]);
  const deleteProgram: NutritionProgramAppApi["delete"] =
    deleteImpl ?? vi.fn(async () => undefined);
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
              list,
              create: vi.fn(),
              getDetail: vi.fn(),
              addWeek: vi.fn(),
              delete: deleteProgram,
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
  return { list, deleteProgram };
}

describe("NutritionProgramsPage", () => {
  it("renders empty state", async () => {
    renderPage([]);

    expect(await screen.findByRole("heading", { name: "Nutrition programs" })).toBeTruthy();
    expect(await screen.findByText("No programs yet")).toBeTruthy();
  });

  it("deletes a program after confirmation", async () => {
    const keep = sampleProgram("id-keep", "Keep me");
    const remove = sampleProgram("id-remove", "Remove me");
    let currentPrograms: NutritionProgram[] = [keep, remove];
    const list: NutritionProgramAppApi["list"] = vi.fn(async () => [...currentPrograms]);
    const deleteProgram: NutritionProgramAppApi["delete"] = vi.fn(async (id: string) => {
      currentPrograms = currentPrograms.filter((program) => program.id !== id);
    });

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
                list,
                create: vi.fn(),
                getDetail: vi.fn(),
                addWeek: vi.fn(),
                delete: deleteProgram,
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

    fireEvent.click(await screen.findByRole("button", { name: "Delete Remove me" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(deleteProgram).toHaveBeenCalledWith("id-remove");
    });
    await waitFor(() => {
      expect(screen.queryByText("Remove me")).toBeNull();
    });
    expect(screen.getByText("Keep me")).toBeTruthy();
  });

  it("does not delete when the user cancels", async () => {
    const program = sampleProgram("id-1", "Tomato plan");
    const { deleteProgram } = renderPage([program]);

    fireEvent.click(await screen.findByRole("button", { name: "Delete Tomato plan" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(deleteProgram).not.toHaveBeenCalled();
    expect(screen.getByText("Tomato plan")).toBeTruthy();
  });
});