/** @vitest-environment jsdom */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { NNLS_ALGORITHM_ID, NNLS_ZERO_DOSE_THRESHOLD_PARAM } from "../../domain/nutrition-formulation";
import { AppServicesProvider } from "../context/AppServicesContext";
import {
  defaultStartupInfo,
  emptyDosagesApi,
  emptyFertilizerPricesApi,
  emptyLegacyMigrationApi,
  emptyLocalBackupApi,
  emptyNutritionProgramsApi,
} from "../test-helpers/default-app-services-extras";
import { appTheme } from "../theme/app-theme";
import { NutritionProgramWizardPage } from "./NutritionProgramWizardPage";

const referenceProgram = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Reference plan",
  referenceVolume: 100,
  referenceVolumeUnit: "L" as const,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const fertilizer = createTestFertilizer({ name: "Test fert" });

describe("NutritionProgramWizardPage", () => {
  it("invalidates results after wizard volume changes", async () => {
    const runFormulation = vi.fn(async () => ({
      referenceProgramId: referenceProgram.id,
      wizardVolumeLiters: 100,
      referenceVolumeLiters: 100,
      weeks: [
        {
          weekId: "week-1",
          weekLabel: "Week 1",
          sortOrder: 1,
          scaledTargetMgByNutrientId: {},
          result: {
            kind: "success" as const,
            path: "identity" as const,
            doses: [],
            fittedMgByNutrientId: new Map(),
            unsuppliedTargetNutrientIds: [],
            residualSumOfSquares: 0,
          },
        },
      ],
    }));

    render(
      <ThemeProvider theme={appTheme}>
        <MemoryRouter>
          <AppServicesProvider
            services={{
              nutrients: { list: vi.fn(async () => []) } as never,
              fertilizers: { list: vi.fn(async () => [fertilizer]) } as never,
              fertilizerCompositions: {} as never,
              dosages: emptyDosagesApi,
              nutritionPrograms: {
                ...emptyNutritionProgramsApi,
                list: vi.fn(async () => [referenceProgram]),
              },
              nutritionFormulation: {
                listAlgorithms: () => [
                  {
                    id: NNLS_ALGORITHM_ID,
                    label: "NNLS",
                    parameters: [
                      { id: NNLS_ZERO_DOSE_THRESHOLD_PARAM, label: "Threshold", defaultValue: 0.001 },
                    ],
                  },
                ],
                runFormulation,
                createProgramFromWizard: vi.fn(),
              },
              fertilizerPrices: emptyFertilizerPricesApi,
              localBackup: emptyLocalBackupApi,
              legacyMigration: emptyLegacyMigrationApi,
              startup: defaultStartupInfo,
            }}
          >
            <NutritionProgramWizardPage />
          </AppServicesProvider>
        </MemoryRouter>
      </ThemeProvider>,
    );

    const referenceInput = await screen.findByLabelText("Reference program");
    fireEvent.mouseDown(referenceInput);
    fireEvent.click(await screen.findByText("Reference plan"));

    fireEvent.change(screen.getByLabelText("Volume (L)"), { target: { value: "100" } });

    const candidateInput = screen.getByLabelText("Candidate fertilizers");
    fireEvent.mouseDown(candidateInput);
    fireEvent.click(screen.getByText("Test fert"));

    fireEvent.click(screen.getByRole("button", { name: "Calculate formulation" }));
    expect(await screen.findByRole("heading", { name: "Results" })).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Volume (L)"), { target: { value: "120" } });
    expect(
      await screen.findByText(
        "Inputs changed after the last calculation. Run calculate again before creating a program.",
      ),
    ).toBeTruthy();
    expect((screen.getByRole("button", { name: "Create program" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});