import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Link as RouterLink, useParams } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DosageApplicationErrorCode } from "../../application/dosages/dosage-errors";
import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";
import { ApplicationError } from "../../application/shared/application-error";
import type { FertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import { ConfirmActionDialog } from "../components/ConfirmActionDialog";
import { useAppServices } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import { AddFertilizerToProgramDialog } from "../nutrition-programs/AddFertilizerToProgramDialog";
import { EditProgramMetadataDialog } from "../nutrition-programs/EditProgramMetadataDialog";
import { ProgramSpreadsheet } from "../nutrition-programs/ProgramSpreadsheet";
import { defaultWeekLabel } from "../../domain/nutrition-programs/program-defaults";
import { DosageCostConsultPanel } from "../nutrition-programs/DosageCostConsultPanel";
import { WeekNutrientSummaryPanel } from "../nutrition-programs/WeekNutrientSummaryPanel";
import {
  buildWeekNutrientSummary,
  reconcileSelectedWeekId,
  effectiveSpreadsheetCellQuantity,
  isValidReferenceVolumeDraft,
  resolveReferenceVolumeForCalculation,
  selectedWeekIdAfterRemoval,
} from "../nutrition-programs/week-nutrient-summary-model";
import { buildWeekDosageCostSummary } from "../nutrition-programs/week-dosage-cost-summary-model";
import type { Nutrient } from "../../domain/nutrients/nutrient";
import {
  buildDosageCostViewModel,
  findSpreadsheetDosageEntry,
} from "../nutrition-programs/dosage-display-model";
import {
  buildProgramSpreadsheetModel,
  getSpreadsheetCell,
  nextWeekSortOrder,
  suggestNextWeekLabel,
} from "../nutrition-programs/program-spreadsheet-model";

export function NutritionProgramDetailPage() {
  const { programId = "" } = useParams();
  const { nutritionPrograms, dosages, fertilizers, fertilizerPrices, nutrients } = useAppServices();
  const [detail, setDetail] = useState<NutritionProgramDetail | null>(null);
  const [fertilizerCatalog, setFertilizerCatalog] = useState<readonly Fertilizer[]>([]);
  const [nutrientCatalog, setNutrientCatalog] = useState<readonly Nutrient[]>([]);
  const [catalogPricesByFertilizerId, setCatalogPricesByFertilizerId] = useState<
    ReadonlyMap<string, FertilizerPrice>
  >(new Map());
  const [summaryWeekId, setSummaryWeekId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [referenceVolumeDraft, setReferenceVolumeDraft] = useState("100");
  const [referenceVolumeFieldError, setReferenceVolumeFieldError] = useState<string | null>(null);
  const [cellDrafts, setCellDrafts] = useState<Record<string, string>>({});
  const [cellFieldErrors, setCellFieldErrors] = useState<Record<string, string>>({});
  const [focusedCellKey, setFocusedCellKey] = useState<string | null>(null);

  const [addFertilizerOpen, setAddFertilizerOpen] = useState(false);

  const [editMetadataOpen, setEditMetadataOpen] = useState(false);
  const [isSavingMetadata, setIsSavingMetadata] = useState(false);
  const [metadataSaveError, setMetadataSaveError] = useState<string | null>(null);
  const [fertilizerOrderSaveError, setFertilizerOrderSaveError] = useState<string | null>(null);
  const [isSavingFertilizerOrder, setIsSavingFertilizerOrder] = useState(false);
  const [isPastingDosageSeries, setIsPastingDosageSeries] = useState(false);

  const [addWeekOpen, setAddWeekOpen] = useState(false);
  const [weekLabel, setWeekLabel] = useState("");

  const [weekEditTarget, setWeekEditTarget] = useState<{ weekId: string; label: string } | null>(
    null,
  );
  const [weekEditLabelDraft, setWeekEditLabelDraft] = useState("");
  const [weekEditLabelError, setWeekEditLabelError] = useState<string | null>(null);

  const [removeWeekTarget, setRemoveWeekTarget] = useState<{ weekId: string; label: string } | null>(
    null,
  );
  const [removeFertilizerTarget, setRemoveFertilizerTarget] = useState<{
    fertilizerId: string;
    name: string;
  } | null>(null);

  const loadDetail = useCallback(
    async (options?: { readonly silent?: boolean }) => {
      if (programId.length === 0) {
        return;
      }
      const silent = options?.silent ?? false;
      if (!silent) {
        setIsLoading(true);
      }
      setErrorMessage(null);
      try {
        const [loaded, allFertilizers, allNutrients] = await Promise.all([
          nutritionPrograms.getDetail(programId),
          fertilizers.list(),
          nutrients.list(),
        ]);
        setDetail(loaded);
        setSummaryWeekId((current) => reconcileSelectedWeekId(current, loaded));
        setReferenceVolumeDraft(String(loaded.program.referenceVolume));
        setFertilizerCatalog(allFertilizers.filter((item) => !item.isArchived));
        setNutrientCatalog(allNutrients.filter((item) => !item.isArchived));
        const fertilizerIds = [
          ...new Set(
            loaded.weeks.flatMap((week) => week.dosages.map((entry) => entry.dosage.fertilizerId)),
          ),
        ];
        const vigentePairs = await Promise.all(
          fertilizerIds.map(async (fertilizerId) => {
            try {
              const availability = await fertilizerPrices.resolveVigente({ fertilizerId });
              return [fertilizerId, availability] as const;
            } catch {
              return [fertilizerId, { status: "ABSENT" as const }] as const;
            }
          }),
        );
        const nextPrices = new Map<string, FertilizerPrice>();
        for (const [fertilizerId, availability] of vigentePairs) {
          if (availability.status === "PRESENT") {
            nextPrices.set(fertilizerId, availability.price);
          }
        }
        setCatalogPricesByFertilizerId(nextPrices);
        if (!silent) {
          setCellDrafts({});
        }
      } catch (error) {
        if (!silent) {
          setDetail(null);
        }
        setErrorMessage(getUserFacingErrorMessage(error));
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    },
    [fertilizerPrices, fertilizers, nutrients, nutritionPrograms, programId],
  );

  const summaryWeekLabel = useMemo(() => {
    if (detail === null || summaryWeekId === null) {
      return "";
    }
    const week = detail.weeks.find((entry) => entry.week.id === summaryWeekId);
    return week?.week.label ?? "";
  }, [detail, summaryWeekId]);

  const referenceVolumeForCalculation = useMemo(() => {
    if (detail === null) {
      return 100;
    }
    return resolveReferenceVolumeForCalculation(
      referenceVolumeDraft,
      detail.program.referenceVolume,
    );
  }, [detail, referenceVolumeDraft]);

  const referenceVolumeForBatchTotalDisplay = useMemo((): number | null => {
    if (!isValidReferenceVolumeDraft(referenceVolumeDraft)) {
      return null;
    }
    return Number(referenceVolumeDraft);
  }, [referenceVolumeDraft]);

  const batchTotalsAvailable = referenceVolumeForBatchTotalDisplay !== null;

  const summaryLines = useMemo(() => {
    if (detail === null || summaryWeekId === null) {
      return [];
    }
    return buildWeekNutrientSummary(
      detail,
      summaryWeekId,
      cellDrafts,
      nutrientCatalog,
      referenceVolumeForCalculation,
    );
  }, [cellDrafts, detail, nutrientCatalog, referenceVolumeForCalculation, summaryWeekId]);

  const fertilizersById = useMemo(
    () => new Map(fertilizerCatalog.map((item) => [item.id, item])),
    [fertilizerCatalog],
  );

  const weekCostByWeekId = useMemo(() => {
    if (detail === null) {
      return new Map<string, ReturnType<typeof buildWeekDosageCostSummary>>();
    }
    return new Map(
      detail.weeks.map((entry) => [
        entry.week.id,
        buildWeekDosageCostSummary(
          detail,
          entry.week.id,
          cellDrafts,
          fertilizersById,
          catalogPricesByFertilizerId,
        ),
      ]),
    );
  }, [catalogPricesByFertilizerId, cellDrafts, detail, fertilizersById]);

  const weekCostSummary = useMemo(() => {
    if (summaryWeekId === null) {
      return null;
    }
    return weekCostByWeekId.get(summaryWeekId) ?? null;
  }, [summaryWeekId, weekCostByWeekId]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const spreadsheetModel = useMemo(() => {
    if (detail === null) {
      return null;
    }
    return buildProgramSpreadsheetModel(
      detail,
      new Map(fertilizerCatalog.map((item) => [item.id, item])),
      referenceVolumeForCalculation,
    );
  }, [detail, fertilizerCatalog, referenceVolumeForCalculation]);

  const focusedDosageConsult = useMemo(() => {
    if (detail === null || spreadsheetModel === null || focusedCellKey === null) {
      return null;
    }
    const [fertilizerId, recipeId] = focusedCellKey.split(":");
    if (fertilizerId === undefined || recipeId === undefined) {
      return null;
    }
    const entry = findSpreadsheetDosageEntry(detail, fertilizerId, recipeId);
    if (entry === null) {
      return null;
    }
    const cell = getSpreadsheetCell(spreadsheetModel, fertilizerId, recipeId);
    if (cell.dosageId === null) {
      return null;
    }
    const row = spreadsheetModel.rows.find((item) => item.fertilizerId === fertilizerId);
    const column = spreadsheetModel.columns.find((item) => item.recipeId === recipeId);
    if (row === undefined || column === undefined) {
      return null;
    }
    const quantity = effectiveSpreadsheetCellQuantity(
      fertilizerId,
      recipeId,
      entry.dosage.quantity,
      cellDrafts,
    );
    const fertilizer = fertilizerCatalog.find((item) => item.id === fertilizerId);
    return {
      dosage: entry.dosage,
      snapshot: entry.snapshot,
      fertilizerName: row.name,
      weekLabel: column.label,
      quantity,
      cost: buildDosageCostViewModel({
        snapshot: entry.snapshot,
        quantity,
        quantityUnit: entry.dosage.quantityUnit,
        fertilizer,
        catalogPrice: catalogPricesByFertilizerId.get(fertilizerId),
      }),
    };
  }, [
    catalogPricesByFertilizerId,
    cellDrafts,
    detail,
    fertilizerCatalog,
    focusedCellKey,
    spreadsheetModel,
  ]);

  const addableFertilizers = useMemo(() => {
    if (spreadsheetModel === null) {
      return fertilizerCatalog;
    }
    const inProgram = new Set(spreadsheetModel.rows.map((row) => row.fertilizerId));
    return fertilizerCatalog.filter((item) => !inProgram.has(item.id));
  }, [fertilizerCatalog, spreadsheetModel]);

  async function persistReferenceVolumeIfNeeded() {
    if (detail === null) {
      return;
    }
    if (!isValidReferenceVolumeDraft(referenceVolumeDraft)) {
      setReferenceVolumeFieldError("Reference volume must be a positive number.");
      setReferenceVolumeDraft(String(detail.program.referenceVolume));
      return;
    }
    const value = Number(referenceVolumeDraft);
    if (value === detail.program.referenceVolume) {
      setReferenceVolumeFieldError(null);
      return;
    }
    setActionError(null);
    try {
      await nutritionPrograms.updateReferenceVolume(programId, value);
      await loadDetail({ silent: true });
      setReferenceVolumeFieldError(null);
    } catch (error) {
      setActionError(getUserFacingErrorMessage(error));
    }
  }

  function handleReferenceVolumeDraftChange(nextValue: string) {
    setReferenceVolumeFieldError(null);
    setReferenceVolumeDraft(nextValue);
  }

  function clearCellDraftState(draftKey: string) {
    setCellDrafts((current) => {
      if (!(draftKey in current)) {
        return current;
      }
      const { [draftKey]: _removed, ...rest } = current;
      return rest;
    });
    setCellFieldErrors((current) => {
      if (!(draftKey in current)) {
        return current;
      }
      const { [draftKey]: _removed, ...rest } = current;
      return rest;
    });
  }

  function handleCellDraftChange(draftKey: string, value: string) {
    setCellFieldErrors((current) => {
      if (!(draftKey in current)) {
        return current;
      }
      const { [draftKey]: _removed, ...rest } = current;
      return rest;
    });
    setCellDrafts((current) => ({
      ...current,
      [draftKey]: value,
    }));
  }

  async function handlePasteDosageSeries(
    fertilizerId: string,
    quantities: readonly number[],
    focusDraftKey: string,
  ) {
    if (spreadsheetModel === null) {
      return;
    }

    setActionError(null);
    setCellFieldErrors((current) => {
      if (!(focusDraftKey in current)) {
        return current;
      }
      const { [focusDraftKey]: _removed, ...rest } = current;
      return rest;
    });

    const columnCount = spreadsheetModel.columns.length;
    const mappedCount = Math.min(columnCount, quantities.length);
    const revisions: Array<{ draftKey: string; dosageId: string; quantity: number }> = [];

    for (let index = 0; index < mappedCount; index += 1) {
      const column = spreadsheetModel.columns[index]!;
      const cell = getSpreadsheetCell(spreadsheetModel, fertilizerId, column.recipeId);
      const draftKey = `${fertilizerId}:${column.recipeId}`;
      const quantity = quantities[index]!;
      if (cell.dosageId === null) {
        setCellFieldErrors((current) => ({
          ...current,
          [focusDraftKey]: "Cannot save dosage for this cell.",
        }));
        return;
      }
      if (quantity !== cell.quantity) {
        revisions.push({ draftKey, dosageId: cell.dosageId, quantity });
      }
    }

    for (let index = 0; index < mappedCount; index += 1) {
      clearCellDraftState(`${fertilizerId}:${spreadsheetModel.columns[index]!.recipeId}`);
    }

    if (revisions.length === 0) {
      return;
    }

    setIsPastingDosageSeries(true);
    try {
      for (const revision of revisions) {
        try {
          await dosages.reviseApplication(revision.dosageId, { quantity: revision.quantity });
        } catch (error) {
          if (
            error instanceof ApplicationError &&
            error.code === DosageApplicationErrorCode.NO_EFFECTIVE_CHANGE
          ) {
            continue;
          }
          throw error;
        }
      }
      await loadDetail({ silent: true });
      for (const revision of revisions) {
        clearCellDraftState(revision.draftKey);
      }
    } catch (error) {
      setCellFieldErrors((current) => ({
        ...current,
        [focusDraftKey]: getUserFacingErrorMessage(error),
      }));
    } finally {
      setIsPastingDosageSeries(false);
    }
  }

  async function handleCommitCell(
    fertilizerId: string,
    recipeId: string,
    quantity: number,
    dosageId: string | null,
  ) {
    if (dosageId === null) {
      return;
    }
    const draftKey = `${fertilizerId}:${recipeId}`;
    setActionError(null);
    try {
      await dosages.reviseApplication(dosageId, { quantity });
      await loadDetail({ silent: true });
      clearCellDraftState(draftKey);
    } catch (error) {
      if (
        error instanceof ApplicationError &&
        error.code === DosageApplicationErrorCode.NO_EFFECTIVE_CHANGE
      ) {
        clearCellDraftState(draftKey);
        return;
      }
      setCellFieldErrors((current) => ({
        ...current,
        [draftKey]: getUserFacingErrorMessage(error),
      }));
    }
  }

  async function handleAddFertilizer(fertilizerId: string) {
    setActionError(null);
    try {
      await nutritionPrograms.addFertilizer(programId, fertilizerId);
      setAddFertilizerOpen(false);
      await loadDetail();
    } catch (error) {
      setActionError(getUserFacingErrorMessage(error));
    }
  }

  function openAddWeekDialog() {
    if (detail === null) {
      return;
    }
    const weekColumns = detail.weeks.map((entry) => ({
      weekId: entry.week.id,
      label: entry.week.label,
      sortOrder: entry.week.sortOrder,
      recipeId: entry.recipe.id,
    }));
    const nextSort = nextWeekSortOrder(weekColumns);
    setWeekLabel(
      suggestNextWeekLabel(
        detail.weeks.map((entry) => entry.week.label),
        nextSort,
      ),
    );
    setAddWeekOpen(true);
  }

  async function handleAddWeek() {
    if (detail === null) {
      return;
    }
    setActionError(null);
    const sortOrder = nextWeekSortOrder(
      detail.weeks.map((entry) => ({
        weekId: entry.week.id,
        label: entry.week.label,
        sortOrder: entry.week.sortOrder,
        recipeId: entry.recipe.id,
      })),
    );
    try {
      await nutritionPrograms.addWeek({
        programId,
        label: weekLabel.trim(),
        sortOrder,
      });
      setAddWeekOpen(false);
      setWeekLabel(defaultWeekLabel(sortOrder));
      await loadDetail();
    } catch (error) {
      setActionError(getUserFacingErrorMessage(error));
    }
  }

  function openWeekEdit(weekId: string, label: string) {
    setWeekEditLabelError(null);
    setWeekEditLabelDraft(label);
    setWeekEditTarget({ weekId, label });
  }

  function openEditMetadataDialog() {
    setMetadataSaveError(null);
    setEditMetadataOpen(true);
  }

  async function handleFertilizerDisplayOrderChange(orderedFertilizerIds: readonly string[]) {
    setIsSavingFertilizerOrder(true);
    setFertilizerOrderSaveError(null);
    try {
      const updatedProgram = await nutritionPrograms.updateFertilizerDisplayOrder(
        programId,
        orderedFertilizerIds,
      );
      setDetail((current) =>
        current === null ? current : { ...current, program: updatedProgram },
      );
    } catch (error) {
      setFertilizerOrderSaveError(getUserFacingErrorMessage(error));
    } finally {
      setIsSavingFertilizerOrder(false);
    }
  }

  async function handleSaveProgramMetadata(input: { name: string; description: string | null }) {
    setIsSavingMetadata(true);
    setMetadataSaveError(null);
    setActionError(null);
    try {
      await nutritionPrograms.updateMetadata(programId, input);
      setEditMetadataOpen(false);
      await loadDetail({ silent: true });
    } catch (error) {
      setMetadataSaveError(getUserFacingErrorMessage(error));
    } finally {
      setIsSavingMetadata(false);
    }
  }

  async function handleSaveWeekLabel() {
    if (weekEditTarget === null) {
      return;
    }
    const trimmed = weekEditLabelDraft.trim();
    if (trimmed.length === 0) {
      setWeekEditLabelError("Week label is required.");
      return;
    }
    setWeekEditLabelError(null);
    setActionError(null);
    try {
      await nutritionPrograms.updateWeekLabel(programId, weekEditTarget.weekId, trimmed);
      setWeekEditTarget(null);
      await loadDetail();
    } catch (error) {
      const message = getUserFacingErrorMessage(error);
      setWeekEditLabelError(message);
    }
  }

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" py={8}>
        <CircularProgress aria-label="Loading program" />
      </Box>
    );
  }

  if (detail === null) {
    return (
      <Stack spacing={2}>
        <Alert severity="error">{errorMessage ?? "Program was not found."}</Alert>
        <Button component={RouterLink} to="/programs">
          Back to programs
        </Button>
      </Stack>
    );
  }

  return (
    <Stack spacing={3}>
      <Stack spacing={1}>
        <Button component={RouterLink} to="/programs" sx={{ alignSelf: "flex-start" }}>
          Back to programs
        </Button>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          alignItems={{ sm: "flex-start" }}
          justifyContent="space-between"
        >
          <Stack spacing={1} sx={{ minWidth: 0 }}>
            <Typography variant="h1" component="h1">
              {detail.program.name}
            </Typography>
            {detail.program.description !== undefined && (
              <Typography variant="body1" color="text.secondary">
                {detail.program.description}
              </Typography>
            )}
          </Stack>
          <Button variant="outlined" onClick={openEditMetadataDialog} sx={{ flexShrink: 0 }}>
            Edit program
          </Button>
        </Stack>
      </Stack>

      {actionError !== null && <Alert severity="error">{actionError}</Alert>}

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={{ xs: 2, sm: 1 }}
        alignItems={{ xs: "stretch", sm: "center" }}
        useFlexGap
        sx={{ width: "100%" }}
      >
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            variant="contained"
            startIcon={<AddOutlinedIcon />}
            onClick={() => setAddFertilizerOpen(true)}
            disabled={addableFertilizers.length === 0}
          >
            Add fertilizer
          </Button>
          <Button variant="outlined" startIcon={<AddOutlinedIcon />} onClick={openAddWeekDialog}>
            Add week
          </Button>
        </Stack>
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          sx={{ ml: { sm: "auto" }, flexShrink: 0 }}
        >
          <Typography
            component="label"
            htmlFor="program-reference-volume"
            variant="body2"
            color={referenceVolumeFieldError !== null ? "error" : "text.primary"}
            sx={{ whiteSpace: "nowrap" }}
          >
            Volume (L)
          </Typography>
          <TextField
            id="program-reference-volume"
            type="number"
            size="small"
            value={referenceVolumeDraft}
            onChange={(event) => handleReferenceVolumeDraftChange(event.target.value)}
            onBlur={() => void persistReferenceVolumeIfNeeded()}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.currentTarget.blur();
              }
            }}
            error={referenceVolumeFieldError !== null}
            helperText={referenceVolumeFieldError ?? undefined}
            inputProps={{ min: 0, step: "any" }}
            sx={{
              "& .MuiOutlinedInput-root": {
                width: "4.5rem",
              },
              "& .MuiOutlinedInput-input": {
                textAlign: "right",
                px: 1,
              },
            }}
          />
        </Stack>
      </Stack>

      <Stack spacing={2} sx={{ width: "100%" }}>
        <ProgramSpreadsheet
          detail={detail}
          fertilizers={fertilizerCatalog}
          referenceVolume={referenceVolumeForCalculation}
          cellDrafts={cellDrafts}
          cellFieldErrors={cellFieldErrors}
          onCellDraftChange={handleCellDraftChange}
          onCellFieldError={(key, message) => {
            if (message === null) {
              setCellFieldErrors((current) => {
                if (!(key in current)) {
                  return current;
                }
                const { [key]: _removed, ...rest } = current;
                return rest;
              });
              return;
            }
            setCellFieldErrors((current) => ({
              ...current,
              [key]: message,
            }));
          }}
          onRevertCellDraft={clearCellDraftState}
          onCommitCell={(fertilizerId, recipeId, quantity, dosageId) =>
            void handleCommitCell(fertilizerId, recipeId, quantity, dosageId)
          }
          onPasteDosageSeries={(fertilizerId, quantities, focusDraftKey) =>
            void handlePasteDosageSeries(fertilizerId, quantities, focusDraftKey)
          }
          isPastingDosageSeries={isPastingDosageSeries}
          focusedCellKey={focusedCellKey}
          onFocusCell={setFocusedCellKey}
          selectedWeekId={summaryWeekId}
          onWeekSelect={setSummaryWeekId}
          onWeekManage={(weekId, label) => openWeekEdit(weekId, label)}
          onRemoveFertilizerClick={(fertilizerId, name) =>
            setRemoveFertilizerTarget({ fertilizerId, name })
          }
          weekCostByWeekId={weekCostByWeekId}
          onFertilizerDisplayOrderChange={handleFertilizerDisplayOrderChange}
          fertilizerOrderSaveError={fertilizerOrderSaveError}
          isSavingFertilizerOrder={isSavingFertilizerOrder}
        />
        {focusedDosageConsult !== null && (
          <DosageCostConsultPanel
            dosage={focusedDosageConsult.dosage}
            snapshot={focusedDosageConsult.snapshot}
            referenceVolume={referenceVolumeForCalculation}
            fertilizerName={focusedDosageConsult.fertilizerName}
            weekLabel={focusedDosageConsult.weekLabel}
            quantity={focusedDosageConsult.quantity}
            cost={focusedDosageConsult.cost}
          />
        )}
        {summaryWeekId !== null && weekCostSummary !== null && (
          <WeekNutrientSummaryPanel
            weekLabel={summaryWeekLabel}
            lines={summaryLines}
            referenceVolumeLiters={referenceVolumeForBatchTotalDisplay}
            batchTotalsAvailable={batchTotalsAvailable}
            costSummary={weekCostSummary}
          />
        )}
      </Stack>

      <EditProgramMetadataDialog
        open={editMetadataOpen}
        initialName={detail.program.name}
        initialDescription={detail.program.description ?? ""}
        isSaving={isSavingMetadata}
        saveError={metadataSaveError}
        onClose={() => {
          if (isSavingMetadata) {
            return;
          }
          setEditMetadataOpen(false);
          setMetadataSaveError(null);
        }}
        onSave={handleSaveProgramMetadata}
      />

      <AddFertilizerToProgramDialog
        open={addFertilizerOpen}
        options={addableFertilizers}
        optionsLoading={isLoading}
        optionsError={null}
        onClose={() => setAddFertilizerOpen(false)}
        onConfirm={(fertilizerId) => void handleAddFertilizer(fertilizerId)}
      />

      <Dialog open={addWeekOpen} onClose={() => setAddWeekOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add week</DialogTitle>
        <DialogContent>
          <TextField
            label="Week label"
            value={weekLabel}
            onChange={(event) => setWeekLabel(event.target.value)}
            fullWidth
            required
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddWeekOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={weekLabel.trim().length === 0}
            onClick={() => void handleAddWeek()}
          >
            Save week
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={weekEditTarget !== null}
        onClose={() => setWeekEditTarget(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Edit week</DialogTitle>
        <DialogContent>
          <TextField
            label="Week label"
            value={weekEditLabelDraft}
            onChange={(event) => {
              setWeekEditLabelDraft(event.target.value);
              setWeekEditLabelError(null);
            }}
            fullWidth
            required
            error={weekEditLabelError !== null}
            helperText={weekEditLabelError ?? undefined}
            sx={{ mt: 1 }}
            autoFocus
          />
        </DialogContent>
        <DialogActions sx={{ justifyContent: "space-between", px: 3, pb: 2 }}>
          <Button
            color="error"
            onClick={() => {
              if (weekEditTarget === null) {
                return;
              }
              const target = weekEditTarget;
              setWeekEditTarget(null);
              setRemoveWeekTarget({ weekId: target.weekId, label: target.label });
            }}
          >
            Delete week
          </Button>
          <Stack direction="row" spacing={1}>
            <Button onClick={() => setWeekEditTarget(null)}>Cancel</Button>
            <Button variant="contained" onClick={() => void handleSaveWeekLabel()}>
              Save
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>

      <ConfirmActionDialog
        open={removeWeekTarget !== null}
        title="Remove week?"
        description={
          removeWeekTarget === null
            ? ""
            : `Remove ${removeWeekTarget.label} and all dosages in that column? This cannot be undone.`
        }
        confirmLabel="Remove week"
        onCancel={() => setRemoveWeekTarget(null)}
        onConfirm={async () => {
          if (removeWeekTarget === null || detail === null) {
            return;
          }
          const removedWeekId = removeWeekTarget.weekId;
          setSummaryWeekId((current) =>
            selectedWeekIdAfterRemoval(detail, removedWeekId, current),
          );
          await nutritionPrograms.removeWeek(programId, removedWeekId);
          setRemoveWeekTarget(null);
          await loadDetail();
        }}
      />

      <ConfirmActionDialog
        open={removeFertilizerTarget !== null}
        title="Remove fertilizer row?"
        description={
          removeFertilizerTarget === null
            ? ""
            : `Remove ${removeFertilizerTarget.name} from this program and delete all week dosages for it?`
        }
        confirmLabel="Remove fertilizer"
        onCancel={() => setRemoveFertilizerTarget(null)}
        onConfirm={async () => {
          if (removeFertilizerTarget === null) {
            return;
          }
          await nutritionPrograms.removeFertilizer(programId, removeFertilizerTarget.fertilizerId);
          setRemoveFertilizerTarget(null);
          await loadDetail();
        }}
      />
    </Stack>
  );
}