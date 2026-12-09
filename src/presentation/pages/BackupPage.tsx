import CloudDownloadOutlinedIcon from "@mui/icons-material/CloudDownloadOutlined";
import CloudUploadOutlinedIcon from "@mui/icons-material/CloudUploadOutlined";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Typography,
} from "@mui/material";
import type { SelectChangeEvent } from "@mui/material/Select";
import { useId, useRef, useState } from "react";
import type { CultiviumBackupEnvelope } from "../../application/local-backup/backup-envelope";
import type { BackupSummary } from "../../application/local-backup/backup-summary";
import { fetchImportDataTemplateText } from "../../application/local-backup/fetch-import-data-template";
import {
  findImportDataTemplate,
  IMPORT_DATA_TEMPLATES,
} from "../../application/local-backup/import-data-templates";
import type { MergeImportSummary } from "../../application/local-backup/merge-import-summary";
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

function formatMergeSummary(mergeSummary: MergeImportSummary): string {
  const parts = [
    `Nutrients +${mergeSummary.nutrients.toAdd} / skip ${mergeSummary.nutrients.skipped}`,
    `Fertilizers +${mergeSummary.fertilizers.toAdd} / skip ${mergeSummary.fertilizers.skipped}`,
    `Programs +${mergeSummary.nutritionPrograms.toAdd} / skip ${mergeSummary.nutritionPrograms.skipped}`,
    `Dosages +${mergeSummary.dosages.toAdd} / skip ${mergeSummary.dosages.skipped}`,
  ];
  return `${parts.join(" · ")} (total new records: ${mergeSummary.totalToAdd})`;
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
  const [pendingMergeSummary, setPendingMergeSummary] = useState<MergeImportSummary | null>(null);
  const [pendingImportLabel, setPendingImportLabel] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const templateSelectId = useId();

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

  async function prepareImportFromText(text: string, sourceLabel: string | null) {
    const validated = services.localBackup.validateBackupText(text);
    const preview = await services.localBackup.prepareMergeImportPreview(validated.envelope);
    setPendingEnvelope(validated.envelope);
    setPendingSummary(preview.fileSummary);
    setPendingMergeSummary(preview.mergeSummary);
    setPendingImportLabel(sourceLabel);
    setConfirmOpen(true);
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
      await prepareImportFromText(text, null);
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

  function handleTemplateSelection(event: SelectChangeEvent<string>) {
    setSelectedTemplateId(event.target.value);
  }

  async function handleImportSelectedTemplate() {
    const template = findImportDataTemplate(selectedTemplateId);
    if (template === undefined) {
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    setIsImporting(true);
    try {
      const text = await fetchImportDataTemplateText(template);
      await prepareImportFromText(text, template.label);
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

  function clearPendingImport() {
    setConfirmOpen(false);
    setPendingEnvelope(null);
    setPendingSummary(null);
    setPendingMergeSummary(null);
    setPendingImportLabel(null);
  }

  async function runImport(mode: "replace" | "merge") {
    if (pendingEnvelope === null) {
      return;
    }
    setIsImporting(true);
    setErrorMessage(null);
    try {
      const result = await services.localBackup.importBackup(pendingEnvelope, { mode });
      if (mode === "merge") {
        const added = result.mergeSummary?.totalToAdd ?? 0;
        setStatusMessage(
          added === 0
            ? "No new records were imported. Your local data is unchanged."
            : `Imported ${added} new record(s). Local data (${formatSummary(result.summary)}).`,
        );
      } else {
        setStatusMessage(`Backup restored (${formatSummary(result.summary)}).`);
      }
      clearPendingImport();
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
          Export everything stored in this browser, replace it entirely from a JSON backup, or import only
          records that are not already saved locally (matched by id).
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
                Import curated reference data from the repository, choose a JSON backup on this
                device, then fully replace local data or add only new records by id. Invalid files
                are rejected without changing your current database.
              </Typography>
              <FormControl fullWidth disabled={isImporting}>
                <InputLabel id={`${templateSelectId}-label`}>Curated data template</InputLabel>
                <Select
                  labelId={`${templateSelectId}-label`}
                  id={templateSelectId}
                  value={selectedTemplateId}
                  label="Curated data template"
                  onChange={handleTemplateSelection}
                >
                  <MenuItem value="">
                    <em>None</em>
                  </MenuItem>
                  {IMPORT_DATA_TEMPLATES.map((template) => (
                    <MenuItem key={template.id} value={template.id}>
                      {template.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Box>
                <Button
                  variant="contained"
                  startIcon={
                    isImporting && !confirmOpen && selectedTemplateId !== "" ? (
                      <CircularProgress size={18} color="inherit" aria-hidden />
                    ) : (
                      <CloudUploadOutlinedIcon />
                    )
                  }
                  onClick={() => void handleImportSelectedTemplate()}
                  disabled={isImporting || selectedTemplateId === ""}
                  aria-busy={isImporting && !confirmOpen && selectedTemplateId !== ""}
                >
                  {isImporting && !confirmOpen && selectedTemplateId !== ""
                    ? "Downloading…"
                    : "Import selected data"}
                </Button>
              </Box>
              <Typography color="text.secondary" variant="body2">
                Or import a backup file from this device:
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
        title={
          pendingImportLabel === null
            ? "Import backup file?"
            : `Import ${pendingImportLabel}?`
        }
        description={
          pendingSummary === null || pendingMergeSummary === null
            ? "Choose how to import this file."
            : `File contents:\n${formatSummary(pendingSummary)}\n\nImport new records only (existing ids are kept):\n${formatMergeSummary(pendingMergeSummary)}\n\nReplace local data discards everything currently stored in this browser.`
        }
        confirmLabel="Replace local data"
        confirmColor="error"
        secondaryConfirmLabel="Import new records only"
        secondaryConfirmColor="primary"
        isConfirming={isImporting}
        onSecondaryConfirm={() => void runImport("merge")}
        onConfirm={() => void runImport("replace")}
        onCancel={() => {
          if (isImporting) {
            return;
          }
          clearPendingImport();
        }}
      />
    </Stack>
  );
}