# Design: UX-07 — Concentration and total nutrient amount

## Calculation path (unchanged)

`buildWeekNutrientSummary` continues to call `aggregateRecipeNutrientDeliveries(referenceVolume, dosageInputs)`. The engine returns **total element milligrams in the reference batch** per nutrient. Presentation already derives **mg/L** as `batchMg / referenceVolume`.

Each summary line exposes:

- `amountMgPerLiter` (unchanged semantics)
- `amountMgInBatch` (the engine’s `amountMg` before normalization)

Relationship when reference volume is positive finite: `amountMgInBatch ≈ amountMgPerLiter × referenceVolume`.

## Reference volume for display vs preview

- **Concentration preview:** Keep `resolveReferenceVolumeForCalculation` (valid draft wins; invalid draft falls back to persisted volume) so live dosage and volume edits behave as today.
- **Batch total display:** Show totals only when `isValidReferenceVolumeDraft` is true, using the parsed draft liters for the column label. Invalid or empty draft: hide numeric totals and show concise English supporting text (field-level reference volume errors remain on the program control).

## UI

`WeekNutrientSummaryPanel` uses a three-column row layout (symbol, concentration, total) with caption headers. Total column title includes the reference volume when totals are shown. Unavailable nutrients keep "Unavailable" without inventing mg or mg/L totals.

## Tests

Extend `week-nutrient-summary-model` tests for batch mg, volume/dosage updates, and formatting. Extend panel and page tests for dual columns and invalid-volume copy.