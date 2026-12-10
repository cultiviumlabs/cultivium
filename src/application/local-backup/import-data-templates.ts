export type ImportDataTemplate = {
  readonly id: string;
  readonly label: string;
  /** File name under the repository `data/` directory. */
  readonly dataFileName: string;
};

/** Curated backup files shipped in the canonical repo `data/` folder. */
export const IMPORT_DATA_TEMPLATES: readonly ImportDataTemplate[] = [
  {
    id: "general-hydroponics-feed-chart",
    label: "General Hydroponics Feed Chart",
    dataFileName: "general-hydroponics-feed-chart.json",
  },
  {
    id: "brazilian-fertilizers",
    label: "Brazilian Fertilizers",
    dataFileName: "brazilian-fertilizers.json",
  },
  {
    id: "clear-data",
    label: "Clear data",
    dataFileName: "clear-data.json",
  },
] as const;

const GITHUB_RAW_DATA_BASE_URL =
  "https://raw.githubusercontent.com/cultiviumlabs/cultivium/main/data";

export function importDataTemplateRawUrl(template: ImportDataTemplate): string {
  return `${GITHUB_RAW_DATA_BASE_URL}/${template.dataFileName}`;
}

export function findImportDataTemplate(templateId: string): ImportDataTemplate | undefined {
  return IMPORT_DATA_TEMPLATES.find((entry) => entry.id === templateId);
}