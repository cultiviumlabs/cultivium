import { Alert, AlertTitle, Button, Stack } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import type { AppStartupInfo } from "../../composition/app-services";

export type LegacyMigrationAlertProps = {
  readonly startup: AppStartupInfo;
  readonly onReviewMigration?: () => void;
};

function formatBlockedIssues(
  issues: ReadonlyArray<{ readonly message: string }>,
): string {
  return issues.slice(0, 3).map((issue) => issue.message).join(" ");
}

export function LegacyMigrationAlert({ startup, onReviewMigration }: LegacyMigrationAlertProps) {
  const { legacyMigration } = startup;

  if (legacyMigration.kind === "migrated") {
    return (
      <Alert severity="info">
        <AlertTitle>Local data migrated</AlertTitle>
        Legacy nutrition tables were converted into nutrition programs ({legacyMigration.programCount}{" "}
        programs, {legacyMigration.dosageCount} dosages). Export a backup from Backup when you are
        ready.
      </Alert>
    );
  }

  if (legacyMigration.kind === "awaiting_confirmation") {
    return (
      <Alert severity="warning">
        <AlertTitle>Legacy data ready to migrate</AlertTitle>
        <Stack spacing={1}>
          <span>
            Nutrition table data is waiting for your review. Confirm after reading warnings (
            {legacyMigration.programCount} programs, {legacyMigration.dosageCount} dosages).
          </span>
          {onReviewMigration !== undefined ? (
            <Button size="small" variant="outlined" onClick={onReviewMigration}>
              Review migration
            </Button>
          ) : null}
        </Stack>
      </Alert>
    );
  }

  if (legacyMigration.kind === "blocked") {
    return (
      <Alert severity="warning">
        <AlertTitle>Migration paused</AlertTitle>
        <Stack spacing={1}>
          <span>
            Older nutrition table data could not be migrated automatically.{" "}
            {formatBlockedIssues(legacyMigration.issues)} Export a backup, fix the reported rows or
            fertilizers, then restart the app.
          </span>
          <Button component={RouterLink} to="/backup" size="small" variant="outlined">
            Open backup
          </Button>
        </Stack>
      </Alert>
    );
  }

  return null;
}