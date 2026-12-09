/** @vitest-environment jsdom */
import { ThemeProvider } from "@mui/material/styles";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createEmptyBackupEnvelope } from "../../application/local-backup/backup-envelope";
import type { AppServices } from "../../composition/app-services";
import { AppServicesProvider } from "../context/AppServicesContext";
import {
  defaultStartupInfo,
  emptyDosagesApi,
  emptyFertilizerPricesApi,
  emptyLegacyMigrationApi,
  emptyNutritionFormulationApi,
  emptyNutritionProgramsApi,
} from "../test-helpers/default-app-services-extras";
import { appTheme } from "../theme/app-theme";
import { BackupPage } from "./BackupPage";

vi.mock("../../application/local-backup/fetch-import-data-template", () => ({
  fetchImportDataTemplateText: vi.fn(),
}));

import { fetchImportDataTemplateText } from "../../application/local-backup/fetch-import-data-template";

const fetchImportDataTemplateTextMock = vi.mocked(fetchImportDataTemplateText);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function createServices(): AppServices {
  const envelope = createEmptyBackupEnvelope();
  const json = JSON.stringify(envelope);
  return {
    nutrients: {} as never,
    fertilizers: {} as never,
    fertilizerCompositions: {} as never,
    dosages: emptyDosagesApi,
    legacyMigration: emptyLegacyMigrationApi,
    localBackup: {
      exportBackup: vi.fn(),
      validateBackupText: vi.fn(() => ({ envelope, summary: {} as never })),
      prepareMergeImportPreview: vi.fn(async () => ({
        fileSummary: {
          nutrients: 0,
          fertilizers: 0,
          fertilizerCompositions: 0,
          fertilizerPrices: 0,
          nutritionPrograms: 0,
          weeks: 0,
          recipes: 0,
          dosages: 0,
          dosageSnapshots: 0,
        },
        mergeSummary: {
          nutrients: { toAdd: 0, skipped: 0 },
          fertilizers: { toAdd: 0, skipped: 0 },
          nutritionPrograms: { toAdd: 0, skipped: 0 },
          dosages: { toAdd: 0, skipped: 0 },
          totalToAdd: 0,
        },
      })),
      importBackup: vi.fn(),
    },
    nutritionPrograms: emptyNutritionProgramsApi,
    nutritionFormulation: emptyNutritionFormulationApi,
    fertilizerPrices: emptyFertilizerPricesApi,
    startup: defaultStartupInfo,
  };
}

function renderPage() {
  return render(
    <ThemeProvider theme={appTheme}>
      <AppServicesProvider services={createServices()}>
        <BackupPage />
      </AppServicesProvider>
    </ThemeProvider>,
  );
}

describe("BackupPage template import", () => {
  it("disables template import until a template is selected", () => {
    renderPage();
    expect(screen.getByRole("button", { name: "Import selected data" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("downloads the selected template and opens the import confirmation", async () => {
    fetchImportDataTemplateTextMock.mockResolvedValue(JSON.stringify(createEmptyBackupEnvelope()));
    renderPage();

    fireEvent.mouseDown(screen.getByLabelText("Curated data template"));
    fireEvent.click(await screen.findByRole("option", { name: "General Hydroponics Feed Chart" }));

    const importButton = screen.getByRole("button", { name: "Import selected data" });
    expect(importButton).toHaveProperty("disabled", false);
    fireEvent.click(importButton);

    await waitFor(() => {
      expect(fetchImportDataTemplateTextMock).toHaveBeenCalledTimes(1);
    });
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("Import General Hydroponics Feed Chart?");
  });
});