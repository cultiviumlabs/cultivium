import {
  initializeAppPersistence,
  type InitializeAppPersistenceOptions,
} from "../infrastructure/persistence/indexeddb/initialize-app-persistence";
import type { AppServices } from "./app-services";
import { mapToBootstrapError, type BootstrapError } from "./bootstrap-errors";
import { createAppServices } from "./create-app-services";

export type BootstrapSuccess = {
  readonly ok: true;
  readonly services: AppServices;
};

export type BootstrapFailure = {
  readonly ok: false;
  readonly error: BootstrapError;
};

export type BootstrapResult = BootstrapSuccess | BootstrapFailure;

export async function bootstrapApp(
  options: InitializeAppPersistenceOptions = {},
): Promise<BootstrapResult> {
  try {
    const persistence = await initializeAppPersistence(options);
    const services = createAppServices(persistence, options);
    return { ok: true, services };
  } catch (error: unknown) {
    return { ok: false, error: mapToBootstrapError(error) };
  }
}