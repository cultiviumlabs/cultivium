import type { AppStartupInfo } from "../../composition/app-services";
import type { FertilizerPriceAppApi } from "../../composition/create-fertilizer-price-api";

export const defaultStartupInfo: AppStartupInfo = {
  legacyMigration: { kind: "skipped", reason: "no_legacy_rows" },
};

export const emptyNutritionProgramsApi = {
  list: async () => [],
  create: async () => {
    throw new Error("unused");
  },
  getDetail: async () => {
    throw new Error("unused");
  },
  addWeek: async () => {
    throw new Error("unused");
  },
  addFertilizer: async () => {
    throw new Error("unused");
  },
  removeFertilizer: async () => {
    throw new Error("unused");
  },
  removeWeek: async () => {
    throw new Error("unused");
  },
  updateWeekLabel: async () => {
    throw new Error("unused");
  },
  updateReferenceVolume: async () => {
    throw new Error("unused");
  },
  updateMetadata: async () => {
    throw new Error("unused");
  },
  updateFertilizerDisplayOrder: async () => {
    throw new Error("unused");
  },
  delete: async () => {
    throw new Error("unused");
  },
};

export const emptyFertilizerPricesApi: FertilizerPriceAppApi = {
  listByFertilizer: async () => [],
  register: async () => {
    throw new Error("unused");
  },
  resolveVigente: async () => ({ status: "ABSENT" }),
};

export const emptyDosagesApi = {
  add: async () => {
    throw new Error("unused");
  },
  reviseApplication: async () => {
    throw new Error("unused");
  },
};

export const emptyNutritionFormulationApi = {
  listAlgorithms: () => [],
  runFormulation: async () => {
    throw new Error("unused");
  },
  createProgramFromWizard: async () => {
    throw new Error("unused");
  },
};

export const emptyLegacyMigrationApi = {
  confirmPending: async () => {
    throw new Error("unused");
  },
};

export const emptyLocalBackupApi = {
  exportBackup: async () => {
    throw new Error("unused");
  },
  validateBackupText: () => {
    throw new Error("unused");
  },
  prepareMergeImportPreview: async () => {
    throw new Error("unused");
  },
  importBackup: async () => {
    throw new Error("unused");
  },
};