import { describe, expect, it } from "vitest";
import { ApplicationError } from "../shared/application-error";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import { fetchImportDataTemplateText } from "./fetch-import-data-template";
import { IMPORT_DATA_TEMPLATES } from "./import-data-templates";

const template = IMPORT_DATA_TEMPLATES[0]!;

describe("fetchImportDataTemplateText", () => {
  it("returns response body when download succeeds", async () => {
    const json = '{"nutrients":[]}';
    const text = await fetchImportDataTemplateText(template, async () => ({
      ok: true,
      status: 200,
      text: async () => json,
    } as Response));
    expect(text).toBe(json);
  });

  it("throws when response is not ok", async () => {
    await expect(
      fetchImportDataTemplateText(template, async () => ({
        ok: false,
        status: 404,
        text: async () => "",
      } as Response)),
    ).rejects.toMatchObject({
      code: LocalBackupApplicationErrorCode.TEMPLATE_FETCH_FAILED,
    });
  });

  it("throws when fetch rejects", async () => {
    await expect(
      fetchImportDataTemplateText(template, async () => {
        throw new TypeError("network");
      }),
    ).rejects.toBeInstanceOf(ApplicationError);
  });
});