import { ApplicationError } from "../shared/application-error";
import { LocalBackupApplicationErrorCode } from "./backup-errors";
import {
  type ImportDataTemplate,
  importDataTemplateRawUrl,
} from "./import-data-templates";

export type FetchImportDataTemplate = (url: string) => Promise<Response>;

const defaultFetch: FetchImportDataTemplate = (url) => fetch(url);

export async function fetchImportDataTemplateText(
  template: ImportDataTemplate,
  fetchImpl: FetchImportDataTemplate = defaultFetch,
): Promise<string> {
  const url = importDataTemplateRawUrl(template);
  let response: Response;
  try {
    response = await fetchImpl(url);
  } catch {
    throw new ApplicationError(
      LocalBackupApplicationErrorCode.TEMPLATE_FETCH_FAILED,
      `Could not download "${template.label}". Check your network connection and try again.`,
    );
  }
  if (!response.ok) {
    throw new ApplicationError(
      LocalBackupApplicationErrorCode.TEMPLATE_FETCH_FAILED,
      `Could not download "${template.label}" (${response.status}). Try again later or import a local backup file.`,
    );
  }
  return response.text();
}