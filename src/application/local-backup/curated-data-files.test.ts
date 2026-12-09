import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { IMPORT_DATA_TEMPLATES } from "./import-data-templates";
import { validateBackupEnvelopeFromText } from "./validate-backup-envelope";

const projectRoot = resolve(import.meta.dirname, "../../..");

describe("curated data/ backup files", () => {
  it.each(IMPORT_DATA_TEMPLATES.map((template) => [template.dataFileName, template.label]))(
    "%s (%s) validates as backup envelope",
    (dataFileName) => {
      const path = resolve(projectRoot, "data", dataFileName);
      const text = readFileSync(path, "utf8");
      expect(() => validateBackupEnvelopeFromText(text)).not.toThrow();
    },
  );
});