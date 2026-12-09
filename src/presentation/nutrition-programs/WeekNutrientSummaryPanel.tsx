import { Alert, Box, Paper, Stack, Typography } from "@mui/material";
import {
  formatNutrientAmountMg,
  formatNutrientAmountMgPerLiter,
  type WeekNutrientSummaryLine,
} from "./week-nutrient-summary-model";
import type { WeekDosageCostSummary } from "./week-dosage-cost-summary-model";

export type WeekNutrientSummaryPanelProps = {
  readonly weekLabel: string;
  readonly lines: readonly WeekNutrientSummaryLine[];
  /** Parsed reference volume when valid; used in the total batch column label. */
  readonly referenceVolumeLiters: number | null;
  readonly batchTotalsAvailable: boolean;
  readonly costSummary: WeekDosageCostSummary;
};

const gridRowSx = {
  display: "grid",
  gridTemplateColumns: "minmax(2rem, 0.6fr) minmax(0, 1.2fr) minmax(0, 1.2fr)",
  columnGap: 1,
  alignItems: "baseline",
} as const;

const summaryCardSx = {
  p: 2,
  flex: 1,
  minWidth: 0,
} as const;

export function WeekNutrientSummaryPanel({
  weekLabel,
  lines,
  referenceVolumeLiters,
  batchTotalsAvailable,
  costSummary,
}: WeekNutrientSummaryPanelProps) {
  return (
    <Stack
      direction={{ xs: "column", md: "row" }}
      spacing={2}
      alignItems="stretch"
      sx={{ width: "100%" }}
      aria-live="polite"
    >
      <WeekNutrientCompositionCard
        weekLabel={weekLabel}
        lines={lines}
        referenceVolumeLiters={referenceVolumeLiters}
        batchTotalsAvailable={batchTotalsAvailable}
      />
      <WeekCostSummaryCard weekLabel={weekLabel} costSummary={costSummary} />
    </Stack>
  );
}

type WeekNutrientCompositionCardProps = {
  readonly weekLabel: string;
  readonly lines: readonly WeekNutrientSummaryLine[];
  readonly referenceVolumeLiters: number | null;
  readonly batchTotalsAvailable: boolean;
};

function WeekNutrientCompositionCard({
  weekLabel,
  lines,
  referenceVolumeLiters,
  batchTotalsAvailable,
}: WeekNutrientCompositionCardProps) {
  const totalColumnLabel =
    batchTotalsAvailable && referenceVolumeLiters !== null
      ? `Total (${formatDisplayVolumeLiters(referenceVolumeLiters)} L batch)`
      : "Total in batch";

  return (
    <Paper variant="outlined" sx={summaryCardSx}>
      <Typography variant="subtitle2" component="h2" gutterBottom>
        Week nutrients — {weekLabel}
      </Typography>
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
        Element concentration per liter of solution and total mass in the reference batch.
      </Typography>
      {!batchTotalsAvailable ? (
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
          Enter a positive reference volume (L) to see total mass in the batch.
        </Typography>
      ) : null}
      {lines.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Add fertilizers with composition to see nutrient totals.
        </Typography>
      ) : (
        <Stack spacing={0.75}>
          <Box sx={gridRowSx} aria-hidden="true">
            <Typography variant="caption" color="text.secondary" component="span">
              Nutrient
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              component="span"
              sx={{ textAlign: "right" }}
            >
              Concentration
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              component="span"
              sx={{ textAlign: "right" }}
            >
              {totalColumnLabel}
            </Typography>
          </Box>
          <Stack spacing={0.75} component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
            {lines.map((line) => (
              <Typography
                key={line.nutrientId}
                component="li"
                variant="body2"
                sx={gridRowSx}
              >
                <span>{line.symbol}</span>
                <Box component="span" sx={{ textAlign: "right" }}>
                  {line.unavailable
                    ? "Unavailable"
                    : formatNutrientAmountMgPerLiter(line.amountMgPerLiter ?? 0)}
                </Box>
                <Box component="span" sx={{ textAlign: "right" }}>
                  {line.unavailable ? (
                    "—"
                  ) : batchTotalsAvailable ? (
                    formatNutrientAmountMg(line.amountMgInBatch ?? 0)
                  ) : (
                    "—"
                  )}
                </Box>
              </Typography>
            ))}
          </Stack>
        </Stack>
      )}
    </Paper>
  );
}

type WeekCostSummaryCardProps = {
  readonly weekLabel: string;
  readonly costSummary: WeekDosageCostSummary;
};

function WeekCostSummaryCard({ weekLabel, costSummary }: WeekCostSummaryCardProps) {
  return (
    <Paper variant="outlined" sx={summaryCardSx}>
      <Typography variant="subtitle2" component="h2" gutterBottom>
        Week cost — {weekLabel}
      </Typography>
      <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
        Estimated total from unit prices captured on dosage snapshots or from current catalog prices.
      </Typography>
      {costSummary.status === "empty" ? (
        <Typography variant="body2" color="text.secondary">
          Add dosages in this week to estimate cost.
        </Typography>
      ) : (
        <Stack spacing={1}>
          <Typography variant="body2">
            <Box component="span" sx={{ fontWeight: 500 }}>
              Week total
            </Box>
            {" — "}
            {costSummary.totalDisplay}
          </Typography>
          {costSummary.warningMessage !== null ? (
            <Alert severity="warning" role="status" sx={{ py: 0.25 }}>
              {costSummary.warningMessage}
            </Alert>
          ) : null}
        </Stack>
      )}
    </Paper>
  );
}

function formatDisplayVolumeLiters(volumeLiters: number): string {
  if (Number.isInteger(volumeLiters)) {
    return String(volumeLiters);
  }
  return String(volumeLiters);
}