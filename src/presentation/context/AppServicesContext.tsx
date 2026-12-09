import { createContext, useContext, type ReactNode } from "react";
import type { AppServices } from "../../composition/app-services";

const AppServicesContext = createContext<AppServices | null>(null);

export type AppServicesProviderProps = {
  readonly services: AppServices;
  readonly children: ReactNode;
};

export function AppServicesProvider({ services, children }: AppServicesProviderProps) {
  return <AppServicesContext.Provider value={services}>{children}</AppServicesContext.Provider>;
}

export function useAppServices(): AppServices {
  const value = useContext(AppServicesContext);
  if (value === null) {
    throw new Error("useAppServices must be used within AppServicesProvider after bootstrap.");
  }
  return value;
}