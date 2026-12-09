import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  List,
  ListItem,
  ListItemText,
  Stack,
  Typography,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useState } from "react";
import type { LegacyNutritionTablesMigrationStatus } from "../../infrastructure/persistence/indexeddb/migrations/run-legacy-nutrition-tables-migration";
import type { LegacyMigrationAppApi } from "../../composition/create-legacy-migration-api";

export type LegacyMigrationConfirmDialogProps = {
  readonly status: Extract<LegacyNutritionTablesMigrationStatus, { kind: "awaiting_confirmation" }>;
  readonly legacyMigration: LegacyMigrationAppApi;
  readonly onDismiss: () => void;
  readonly onConfirmed: () => void;
};

export function LegacyMigrationConfirmDialog({
  status,
  legacyMigration,
  onDismiss,
  onConfirmed,
}: LegacyMigrationConfirmDialogProps) {
  const [isApplying, setIsApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  async function handleConfirm() {
    setIsApplying(true);
    setApplyError(null);
    try {
      const result = await legacyMigration.confirmPending();
      if (result.kind !== "migrated") {
        setApplyError("Migration could not be completed. Your legacy data was left unchanged.");
        return;
      }
      onConfirmed();
    } catch {
      setApplyError("Migration could not be completed. Your legacy data was left unchanged.");
    } finally {
      setIsApplying(false);
    }
  }

  return (
    <Dialog
      open
      onClose={isApplying ? undefined : onDismiss}
      fullWidth
      maxWidth="sm"
      aria-labelledby="legacy-migration-dialog-title"
    >
      <DialogTitle id="legacy-migration-dialog-title">Review legacy nutrition data</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 0.5 }}>
          <Typography variant="body2">
            Older nutrition table data can be converted into nutrition programs ({status.programCount}{" "}
            programs, {status.dosageCount} dosages). Review the warnings below before continuing.
          </Typography>
          <Alert severity="info">
            Export a backup from{" "}
            <Link component={RouterLink} to="/backup">
              Backup
            </Link>{" "}
            before migrating if you have not saved your data recently.
          </Alert>
          <Typography variant="subtitle2" component="p">
            Warnings (non-blocking)
          </Typography>
          <List dense disablePadding>
            {status.warnings.map((warning) => (
              <ListItem key={`${warning.severity}-${warning.message}`} disableGutters>
                <ListItemText primary={warning.message} />
              </ListItem>
            ))}
          </List>
          {applyError !== null && (
            <Alert severity="error" role="alert">
              {applyError}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onDismiss} disabled={isApplying}>
          Not now
        </Button>
        <Button
          variant="contained"
          onClick={() => void handleConfirm()}
          disabled={isApplying}
          startIcon={isApplying ? <CircularProgress size={18} color="inherit" /> : undefined}
        >
          {isApplying ? "Migrating…" : "Migrate now"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}