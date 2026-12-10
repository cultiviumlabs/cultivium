import { describe, expect, it } from "vitest";
import {
  IMPORT_DATA_TEMPLATES,
  importDataTemplateRawUrl,
} from "./import-data-templates";

describe("import data templates", () => {
  it("exposes General Hydroponics Feed Chart with canonical raw GitHub URL", () => {
    const template = IMPORT_DATA_TEMPLATES.find(
      (entry) => entry.id === "general-hydroponics-feed-chart",
    );
    expect(template).toBeDefined();
    expect(template?.label).toBe("General Hydroponics Feed Chart");
    expect(importDataTemplateRawUrl(template!)).toBe(
      "https://raw.githubusercontent.com/cultiviumlabs/cultivium/main/data/general-hydroponics-feed-chart.json",
    );
  });

  it("exposes Brazilian Fertilizers with canonical raw GitHub URL", () => {
    const template = IMPORT_DATA_TEMPLATES.find((entry) => entry.id === "brazilian-fertilizers");
    expect(template).toBeDefined();
    expect(template?.label).toBe("Brazilian Fertilizers");
    expect(importDataTemplateRawUrl(template!)).toBe(
      "https://raw.githubusercontent.com/cultiviumlabs/cultivium/main/data/brazilian-fertilizers.json",
    );
  });

  it("exposes Clear data with canonical raw GitHub URL", () => {
    const template = IMPORT_DATA_TEMPLATES.find((entry) => entry.id === "clear-data");
    expect(template).toBeDefined();
    expect(template?.label).toBe("Clear data");
    expect(importDataTemplateRawUrl(template!)).toBe(
      "https://raw.githubusercontent.com/cultiviumlabs/cultivium/main/data/clear-data.json",
    );
  });
});