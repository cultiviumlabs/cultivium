import RefreshIcon from "@mui/icons-material/Refresh";
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useState } from "react";
import { HashRouter } from "react-router-dom";
import { bootstrapApp } from "../../composition/bootstrap-app";
import type { AppServices } from "../../composition/app-services";
import { AppServicesProvider } from "../context/AppServicesContext";
import { AppRoutes } from "../routes/AppRoutes";
import { BrandLogo } from "../brand/BrandLogo";
import { getBootstrapErrorMessage } from "../errors/user-facing-messages";

type BootstrapPhase =
  | { readonly status: "loading" }
  | { readonly status: "error"; readonly message: string }
  | { readonly status: "ready"; readonly services: AppServices };

export function AppBootstrap() {
  const [phase, setPhase] = useState<BootstrapPhase>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  const runBootstrap = useCallback(async (signal: AbortSignal) => {
    setPhase({ status: "loading" });
    const result = await bootstrapApp();
    if (signal.aborted) {
      return;
    }
    if (!result.ok) {
      setPhase({
        status: "error",
        message: getBootstrapErrorMessage(result.error.code),
      });
      return;
    }
    setPhase({ status: "ready", services: result.services });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void runBootstrap(controller.signal);
    return () => {
      controller.abort();
    };
  }, [runBootstrap, attempt]);

  if (phase.status === "loading") {
    return (
      <Box
        component="main"
        role="status"
        aria-live="polite"
        aria-busy="true"
        sx={{
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          px: 2,
        }}
      >
        <Stack spacing={2} alignItems="center" textAlign="center">
          <BrandLogo variant="icon" height={48} />
          <CircularProgress aria-label="Loading local data" />
          <Typography variant="body1">Preparing local storage…</Typography>
        </Stack>
      </Box>
    );
  }

  if (phase.status === "error") {
    return (
      <Box
        component="main"
        sx={{
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          px: 2,
        }}
      >
        <Stack spacing={2} maxWidth={480} width="100%">
          <Alert severity="error" role="alert">
            <AlertTitle>Could not start Cultivium</AlertTitle>
            {phase.message}
          </Alert>
          <Button
            variant="contained"
            startIcon={<RefreshIcon />}
            onClick={() => setAttempt((value) => value + 1)}
          >
            Try again
          </Button>
        </Stack>
      </Box>
    );
  }

  return (
    <AppServicesProvider services={phase.services}>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </AppServicesProvider>
  );
}