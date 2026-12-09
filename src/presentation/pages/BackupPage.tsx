import CloudDownloadOutlinedIcon from "@mui/icons-material/CloudDownloadOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useId, useRef, useState } from "react";
import type { CultiviumBackupEnvelope } from "../../application/local-backup/backup-envelope";
import type { BackupSummary } from "../../application/local-backup/backup-summary";
import { ApplicationError } from "../../application/shared/application-error";
import { ConfirmActionDialog } from "../components/ConfirmActionDialog";
import { useAppServices } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";

function formatSummary(summary: BackupSummary): string {
  return [
    `Nutrients: ${summary.nutrients}`,
    `Fertilizers: ${summary.fertilizers}`,
    `Composition entries: ${summary.fertilizerCompositions}`,
    `Prices: ${summary.fertilizerPrices}`,
    `Programs: ${summary.nutritionPrograms}`,
    `Weeks: ${summary.weeks}`,
    `Recipes: ${summary.recipes}`,
    `Dosages: ${summary.dosages}`,
    `Dosage snapshots: ${summary.dosageSnapshots}`,
  ].join(" · ");
}

function downloadJson(filename: string, json: string): void {
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function BackupPage() {
  const services = useAppServices();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputId = useId();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [pendingEnvelope, setPendingEnvelope] = useState<CultiviumBackupEnvelope | null>(null);
  const [pendingSummary, setPendingSummary] = useState<BackupSummary | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  async function handleExport() {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsExporting(true);
    try {
      const result = await services.localBackup.exportBackup();
      downloadJson(result.filename, result.json);
      setStatusMessage(`Backup exported (${formatSummary(result.summary)}).`);
    } catch (cause) {
      setErrorMessage(
        cause instanceof ApplicationError
          ? cause.message
          : getUserFacingErrorMessage(cause),
      );
    } finally {
      setIsExporting(false);
    }
  }

  function handleChooseFile() {
    fileInputRef.current?.click();
  }

  async function handleFileSelected(file: File | undefined) {
    if (file === undefined) {
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    setIsImporting(true);
    try {
      const text = await file.text();
      const validated = services.localBackup.validateBackupText(text);
      setPendingEnvelope(validated.envelope);
      setPendingSummary(validated.summary);
      setConfirmOpen(true);
    } catch (cause) {
      setErrorMessage(
        cause instanceof ApplicationError
          ? cause.message
          : getUserFacingErrorMessage(cause),
      );
    } finally {
      setIsImporting(false);
      if (fileInputRef.current !== null) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleConfirmImport() {
    if (pendingEnvelope === null) {
      return;
    }
    setIsImporting(true);
    setErrorMessage(null);
    try {
      const summary = await services.localBackup.importBackup(pendingEnvelope);
      setStatusMessage(`Backup restored (${formatSummary(summary)}).`);
      setConfirmOpen(false);
      setPendingEnvelope(null);
      setPendingSummary(null);
    } catch (cause) {
      setErrorMessage(
        cause instanceof ApplicationError
          ? cause.message
          : getUserFacingErrorMessage(cause),
      );
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography component="h1" variant="h1" gutterBottom>
          Backup and restore
        </Typography>
        <Typography color="text.secondary" variant="body1" maxWidth={720}>
          Export everything stored in this browser or replace it entirely from a JSON backup file.
        </Typography>
      </Box>

      {statusMessage !== null ? (
        <Alert severity="success" role="status" onClose={() => setStatusMessage(null)}>
          {statusMessage}
        </Alert>
      ) : null}
      {errorMessage !== null ? (
        <Alert severity="error" role="alert" onClose={() => setErrorMessage(null)}>
          {errorMessage}
        </Alert>
      ) : null}

      <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems="stretch">
        <Card variant="outlined" sx={{ flex: 1 }}>
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="h6" component="h2">
                Export
              </Typography>
              <Typography color="text.secondary" variant="body2">
                Download a single JSON file with nutrients, fertilizers, programs, dosages, prices,
                and historical dosage snapshots.
              </Typography>
              <Box>
                <Button
                  variant="contained"
                  startIcon={
                    isExporting ? (
                      <CircularProgress size={18} color="inherit" aria-hidden />
                    ) : (
                      <CloudDownloadOutlinedIcon />
                    )
                  }
                  onClick={() => void handleExport()}
                  disabled={isExporting}
                  aria-busy={isExporting}
                >
                  {isExporting ? "Exporting…" : "Export backup"}
                </Button>
              </Box>
            </Stack>
          </CardContent>
        </Card>

        <Card variant="outlined" sx={{ flex: 1 }}>
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="h6" component="h2">
                Import
              </Typography>
              <Typography color="text.secondary" variant="body2">
                Validated files still replace all local data after you confirm. Invalid files are
                rejected without changing your current database.
              </Typography>
              <input
                ref={fileInputRef}
                id={fileInputId}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(event) => void handleFileSelected(event.target.files?.[0])}
              />
              <Box>
                <Button
                  variant="outlined"
                  startIcon={
                    isImporting && !confirmOpen ? (
                      <CircularProgress size={18} aria-hidden />
                    ) : (
                      <CloudUploadOutlinedIcon />
                    )
                  }
                  onClick={handleChooseFile}
                  disabled={isImporting}
                  aria-busy={isImporting && !confirmOpen}
                >
                  {isImporting && !confirmOpen ? "Reading file…" : "Choose backup file"}
                </Button>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Stack>

      <ConfirmActionDialog
        open={confirmOpen}
        title="Replace local data?"
        description={
          pendingSummary === null
            ? "This will replace all local data."
            : `This will fully replace your local database.\n\n${formatSummary(pendingSummary)}\n\nThis cannot be merged or undone from the app.`
        }
        confirmLabel="Replace local data"
        confirmColor="error"
        isConfirming={isImporting}
        onConfirm={() => void handleConfirmImport()}
        onCancel={() => {
          if (isImporting) {
            return;
          }
          setConfirmOpen(false);
          setPendingEnvelope(null);
          setPendingSummary(null);
        }}
      />
    </Stack>
  );
}