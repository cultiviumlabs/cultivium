import { Alert, Paper, Stack, Typography } from "@mui/material";
import type { DosageSnapshot } from "../../domain/dosage-snapshots/dosage-snapshot";
import type { Dosage } from "../../domain/nutrition-programs/dosage";
import {
  formatDosageApplication,
  type DosageCostViewModel,
  snapshotMigrationCaptureNotice,
  snapshotOriginUserLabel,
} from "./dosage-display-model";

export type DosageCostConsultPanelProps = {
  readonly dosage: Dosage;
  readonly snapshot: DosageSnapshot;
  readonly referenceVolume: number;
  readonly fertilizerName: string;
  readonly weekLabel: string;
  readonly quantity: number;
  readonly cost: DosageCostViewModel;
};

export function DosageCostConsultPanel({
  dosage,
  snapshot,
  referenceVolume,
  fertilizerName,
  weekLabel,
  quantity,
  cost,
}: DosageCostConsultPanelProps) {
  const originLabel = snapshotOriginUserLabel(snapshot.snapshotOrigin);
  const migrationNotice = snapshotMigrationCaptureNotice(snapshot.snapshotOrigin);

  return (
    <Paper variant="outlined" sx={{ p: 2 }} aria-live="polite">
      <Typography variant="subtitle2" component="h2" gutterBottom>
        Dosage cost — {fertilizerName}, {weekLabel}
      </Typography>
      <Stack spacing={1}>
        <Typography variant="body2" color="text.secondary">
          {formatDosageApplication(dosage, referenceVolume, "L", quantity)}
        </Typography>
        <Typography variant="body2">{cost.headline}</Typography>
        {cost.detail !== undefined && (
          <Typography variant="body2" color="text.secondary">
            {cost.detail}
          </Typography>
        )}
        {originLabel !== null && (
          <Typography variant="body2" color="text.secondary">
            {originLabel}
          </Typography>
        )}
        {migrationNotice !== null && (
          <Alert severity="info" sx={{ py: 0.5 }}>
            {migrationNotice}
          </Alert>
        )}
      </Stack>
    </Paper>
  );
}