import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DraggableAttributes,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ClipboardEvent, KeyboardEvent, ReactNode } from "react";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
import {
  buildProgramSpreadsheetModel,
  getSpreadsheetCell,
  parseDosageSeriesPaste,
  parseSpreadsheetDosageDraft,
  parseWeekHeaderLabel,
  spreadsheetFertilizerColumnSx,
  spreadsheetWeekColumnSx,
  spreadsheetWeekColumnWidthPx,
  type ProgramSpreadsheetModel,
  type SpreadsheetFertilizerRow,
} from "./program-spreadsheet-model";
import type { NutritionProgramDetail } from "../../application/nutrition-programs/get-nutrition-program-detail";
import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import type { WeekDosageCostSummary } from "./week-dosage-cost-summary-model";
import { formatDosageQuantity } from "../format/format-display-number";

type ProgramSpreadsheetProps = {
  readonly detail: NutritionProgramDetail;
  readonly fertilizers: readonly Fertilizer[];
  readonly cellDrafts: Readonly<Record<string, string>>;
  readonly cellFieldErrors: Readonly<Record<string, string>>;
  readonly onCellDraftChange: (draftKey: string, value: string) => void;
  readonly onCellFieldError: (draftKey: string, message: string | null) => void;
  readonly onRevertCellDraft: (draftKey: string) => void;
  readonly onCommitCell: (
    fertilizerId: string,
    recipeId: string,
    quantity: number,
    dosageId: string | null,
  ) => void;
  readonly onPasteDosageSeries: (
    fertilizerId: string,
    quantities: readonly number[],
    focusDraftKey: string,
  ) => void;
  readonly isPastingDosageSeries?: boolean;
  readonly focusedCellKey: string | null;
  readonly onFocusCell: (key: string) => void;
  readonly onWeekSelect: (weekId: string) => void;
  readonly onWeekManage: (weekId: string, label: string) => void;
  readonly selectedWeekId?: string | null;
  readonly onRemoveFertilizerClick: (fertilizerId: string, name: string) => void;
  readonly referenceVolume?: number;
  readonly weekCostByWeekId: ReadonlyMap<string, WeekDosageCostSummary>;
  readonly onFertilizerDisplayOrderChange?: (orderedFertilizerIds: readonly string[]) => void | Promise<void>;
  readonly fertilizerOrderSaveError?: string | null;
  readonly isSavingFertilizerOrder?: boolean;
};

function draftKey(fertilizerId: string, recipeId: string): string {
  return `${fertilizerId}:${recipeId}`;
}

export function ProgramSpreadsheet({
  detail,
  fertilizers,
  cellDrafts,
  cellFieldErrors,
  onCellDraftChange,
  onCellFieldError,
  onRevertCellDraft,
  onCommitCell,
  onPasteDosageSeries,
  isPastingDosageSeries = false,
  focusedCellKey,
  onFocusCell,
  onWeekSelect,
  onWeekManage,
  selectedWeekId,
  onRemoveFertilizerClick,
  referenceVolume,
  weekCostByWeekId,
  onFertilizerDisplayOrderChange,
  fertilizerOrderSaveError = null,
  isSavingFertilizerOrder = false,
}: ProgramSpreadsheetProps) {
  const [previewWeekId, setPreviewWeekId] = useState<string | null>(null);
  const [optimisticFertilizerOrderIds, setOptimisticFertilizerOrderIds] = useState<
    readonly string[] | null
  >(null);

  const model = useMemo(
    () =>
      buildProgramSpreadsheetModel(
        detail,
        new Map(fertilizers.map((item) => [item.id, item])),
        referenceVolume,
      ),
    [detail, fertilizers, referenceVolume],
  );

  const serverFertilizerOrderKey =
    detail.program.fertilizerDisplayOrderIds?.join("\0") ?? "";

  useEffect(() => {
    setOptimisticFertilizerOrderIds(null);
  }, [detail.program.id, serverFertilizerOrderKey]);

  useEffect(() => {
    if (fertilizerOrderSaveError !== null) {
      setOptimisticFertilizerOrderIds(null);
    }
  }, [fertilizerOrderSaveError]);

  const displayRows = useMemo((): readonly SpreadsheetFertilizerRow[] => {
    if (optimisticFertilizerOrderIds === null) {
      return model.rows;
    }
    const rowById = new Map(model.rows.map((row) => [row.fertilizerId, row]));
    const ordered: SpreadsheetFertilizerRow[] = [];
    for (const fertilizerId of optimisticFertilizerOrderIds) {
      const row = rowById.get(fertilizerId);
      if (row !== undefined) {
        ordered.push(row);
      }
    }
    for (const row of model.rows) {
      if (!optimisticFertilizerOrderIds.includes(row.fertilizerId)) {
        ordered.push(row);
      }
    }
    return ordered;
  }, [model.rows, optimisticFertilizerOrderIds]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const reorderDisabled =
    model.rows.length < 2 ||
    onFertilizerDisplayOrderChange === undefined ||
    isSavingFertilizerOrder;

  const persistFertilizerOrder = (orderedFertilizerIds: readonly string[]) => {
    void onFertilizerDisplayOrderChange?.(orderedFertilizerIds);
  };

  const handleFertilizerDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over === null || active.id === over.id) {
      return;
    }
    const oldIndex = displayRows.findIndex((row) => row.fertilizerId === active.id);
    const newIndex = displayRows.findIndex((row) => row.fertilizerId === over.id);
    if (oldIndex < 0 || newIndex < 0) {
      return;
    }
    const nextOrderIds = arrayMove([...displayRows], oldIndex, newIndex).map(
      (row) => row.fertilizerId,
    );
    setOptimisticFertilizerOrderIds(nextOrderIds);
    persistFertilizerOrder(nextOrderIds);
  };

  function tryCommitCell(
    key: string,
    displayValue: string,
    fertilizerId: string,
    recipeId: string,
    dosageId: string | null,
  ): boolean {
    const parsed = parseSpreadsheetDosageDraft(displayValue);
    if (!parsed.ok) {
      onCellFieldError(key, parsed.message);
      return false;
    }
    onCellFieldError(key, null);
    onCommitCell(fertilizerId, recipeId, parsed.quantity, dosageId);
    return true;
  }

  return (
    <Box sx={{ position: "relative" }}>
      {isPastingDosageSeries ? (
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            zIndex: 10,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: "rgba(255, 255, 255, 0.6)",
          }}
          aria-busy
          aria-label="Saving pasted dosages"
        >
          <CircularProgress size={32} />
        </Box>
      ) : null}
    <TableContainer
      component={Box}
      sx={{
        maxHeight: "70vh",
        overflow: "auto",
        overflowX: "auto",
        border: 1,
        borderColor: "divider",
      }}
    >
      {fertilizerOrderSaveError !== null ? (
        <Alert severity="error" sx={{ m: 1, py: 0.25 }}>
          {fertilizerOrderSaveError}
        </Alert>
      ) : null}
      <Table size="small" stickyHeader sx={{ width: "max-content" }}>
        <colgroup>
          <col />
          {model.columns.map((column) => (
            <col
              key={column.weekId}
              style={{ width: `${spreadsheetWeekColumnWidthPx}px` }}
            />
          ))}
        </colgroup>
        <TableHead>
          <TableRow>
            <TableCell
              sx={{
                ...spreadsheetFertilizerColumnSx,
                zIndex: 3,
                fontWeight: 700,
              }}
            >
              Fertilizer
            </TableCell>
            {model.columns.map((column) => {
              const headerDisplay = parseWeekHeaderLabel(column.label);
              const isSelected = selectedWeekId === column.weekId;
              const isPreview =
                !isSelected && previewWeekId === column.weekId;
              const columnSurfaceSx = {
                bgcolor: isSelected ? "action.selected" : isPreview ? "action.hover" : undefined,
              } as const;
              return (
                <TableCell
                  key={column.weekId}
                  align="center"
                  sx={{
                    ...spreadsheetWeekColumnSx,
                    verticalAlign: "bottom",
                    position: "relative",
                    ...columnSurfaceSx,
                  }}
                  onMouseEnter={() => setPreviewWeekId(column.weekId)}
                  onMouseLeave={() =>
                    setPreviewWeekId((current) => (current === column.weekId ? null : current))
                  }
                >
                  <IconButton
                    size="small"
                    aria-label={`Manage ${column.label}`}
                    onClick={() => onWeekManage(column.weekId, column.label)}
                    sx={{
                      position: "absolute",
                      top: 0,
                      right: 0,
                      p: 0.25,
                      minWidth: 0,
                      width: 22,
                      height: 22,
                    }}
                  >
                    <EditOutlinedIcon sx={{ fontSize: "0.75rem" }} />
                  </IconButton>
                  <Button
                    variant="text"
                    size="small"
                    onClick={() => onWeekSelect(column.weekId)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onWeekSelect(column.weekId);
                      }
                    }}
                    aria-pressed={isSelected}
                    aria-label={`Select ${column.label}`}
                    sx={{
                      width: "100%",
                      minWidth: 0,
                      textTransform: "none",
                      fontSize: "0.7rem",
                      fontWeight: isSelected ? 700 : 600,
                      lineHeight: 1.1,
                      color: "text.primary",
                      py: 0.25,
                      pr: 2.5,
                      "&:hover": { bgcolor: "action.hover" },
                    }}
                  >
                    {headerDisplay.kind === "week-number" ? (
                      <Box component="span" sx={{ display: "block", whiteSpace: "normal" }}>
                        <Box component="span" sx={{ display: "block" }}>
                          Week
                        </Box>
                        <Box component="span" sx={{ display: "block" }}>
                          {headerDisplay.weekNumber}
                        </Box>
                      </Box>
                    ) : (
                      <Box
                        component="span"
                        sx={{
                          display: "block",
                          whiteSpace: "normal",
                          wordBreak: "break-word",
                          lineHeight: 1.1,
                        }}
                      >
                        {headerDisplay.label}
                      </Box>
                    )}
                  </Button>
                </TableCell>
              );
            })}
          </TableRow>
        </TableHead>
        <TableBody>
          {model.rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={model.columns.length + 1}>
                <Typography variant="body2" color="text.secondary">
                  Add fertilizers to fill the planning sheet. Amounts are per{" "}
                  {model.referenceVolume} L for the whole program.
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            <>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleFertilizerDragEnd}
            >
              <SortableContext
                items={displayRows.map((row) => row.fertilizerId)}
                strategy={verticalListSortingStrategy}
              >
            {displayRows.map((row) => (
              <SortableFertilizerTableRow
                key={row.fertilizerId}
                fertilizerId={row.fertilizerId}
                reorderDisabled={reorderDisabled}
              >
                {(dragHandle) => (
                  <>
                <TableCell sx={{ ...spreadsheetFertilizerColumnSx, zIndex: 2 }}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 0.5,
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", minWidth: 0, gap: 0.25 }}>
                      <FertilizerRowDragHandle
                        fertilizerName={row.name}
                        reorderDisabled={reorderDisabled}
                        dragHandle={dragHandle}
                      />
                      <Typography
                        component="span"
                        variant="body2"
                        sx={{ fontWeight: 600, minWidth: 0 }}
                      >
                        {row.name}{" "}
                        <Typography
                          component="span"
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontWeight: 500 }}
                        >
                          ({row.unitSuffix})
                        </Typography>
                      </Typography>
                    </Box>
                    <Tooltip title="Remove from program">
                      <IconButton
                        size="small"
                        aria-label={`Remove ${row.name} from program`}
                        onClick={() => onRemoveFertilizerClick(row.fertilizerId, row.name)}
                        sx={{ flexShrink: 0 }}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                </TableCell>
                {model.columns.map((column) => {
                  const key = draftKey(row.fertilizerId, column.recipeId);
                  const cell = getSpreadsheetCell(model, row.fertilizerId, column.recipeId);
                  const displayValue =
                    cellDrafts[key] ?? formatDosageQuantity(cell.quantity);
                  const fieldError = cellFieldErrors[key] ?? null;
                  const isSelected = selectedWeekId === column.weekId;
                  const isPreview =
                    !isSelected && previewWeekId === column.weekId;

                  return (
                    <TableCell
                      key={column.weekId}
                      align="center"
                      padding="none"
                      sx={{
                        ...spreadsheetWeekColumnSx,
                        bgcolor: isSelected
                          ? "action.selected"
                          : isPreview
                            ? "action.hover"
                            : undefined,
                      }}
                    >
                      <SpreadsheetCellInput
                        inputKey={key}
                        value={displayValue}
                        fieldError={fieldError}
                        isFocused={focusedCellKey === key}
                        onFocus={() => onFocusCell(key)}
                        onChange={(value) => onCellDraftChange(key, value)}
                        onRevert={() => onRevertCellDraft(key)}
                        onCommit={() =>
                          tryCommitCell(key, displayValue, row.fertilizerId, column.recipeId, cell.dosageId)
                        }
                        onArrow={(direction) => {
                          navigateCell(model, row.fertilizerId, column.recipeId, direction, onFocusCell);
                        }}
                        onTab={(reverse) => {
                          navigateCellTab(model, row.fertilizerId, column.recipeId, reverse, onFocusCell);
                        }}
                        onSeriesPaste={(quantities) =>
                          onPasteDosageSeries(row.fertilizerId, quantities, key)
                        }
                        onSeriesPasteError={(message) => onCellFieldError(key, message)}
                      />
                    </TableCell>
                  );
                })}
                  </>
                )}
              </SortableFertilizerTableRow>
            ))}
              </SortableContext>
            </DndContext>
            <TableRow
              sx={{
                "& td": {
                  borderTopWidth: 2,
                  borderTopColor: "divider",
                  bgcolor: "background.default",
                },
              }}
            >
              <TableCell sx={{ ...spreadsheetFertilizerColumnSx, zIndex: 2 }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  Cost
                </Typography>
              </TableCell>
              {model.columns.map((column) => {
                const cost = weekCostByWeekId.get(column.weekId);
                const isSelected = selectedWeekId === column.weekId;
                const isPreview = !isSelected && previewWeekId === column.weekId;
                const display =
                  cost === undefined || cost.status === "empty"
                    ? "—"
                    : cost.totalDisplay;
                const cell = (
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: cost?.status === "partial" ? 600 : 500,
                      fontSize: "0.75rem",
                      lineHeight: 1.2,
                    }}
                  >
                    {display}
                  </Typography>
                );
                return (
                  <TableCell
                    key={column.weekId}
                    align="center"
                    sx={{
                      ...spreadsheetWeekColumnSx,
                      bgcolor: isSelected
                        ? "action.selected"
                        : isPreview
                          ? "action.hover"
                          : "background.default",
                    }}
                  >
                    {cost?.warningMessage !== null && cost?.warningMessage !== undefined ? (
                      <Tooltip title={cost.warningMessage}>{cell}</Tooltip>
                    ) : (
                      cell
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
            </>
          )}
        </TableBody>
      </Table>
    </TableContainer>
    </Box>
  );
}

type DragHandleProps = {
  readonly attributes: DraggableAttributes;
  readonly listeners: SyntheticListenerMap | undefined;
};

function SortableFertilizerTableRow({
  fertilizerId,
  reorderDisabled,
  children,
}: {
  readonly fertilizerId: string;
  readonly reorderDisabled: boolean;
  readonly children: (dragHandle: DragHandleProps) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: fertilizerId,
    disabled: reorderDisabled,
  });
  return (
    <TableRow
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition: isDragging ? transition : undefined,
        opacity: isDragging ? 0.85 : 1,
      }}
    >
      {children({ attributes, listeners })}
    </TableRow>
  );
}

function FertilizerRowDragHandle({
  fertilizerName,
  reorderDisabled,
  dragHandle,
}: {
  readonly fertilizerName: string;
  readonly reorderDisabled: boolean;
  readonly dragHandle: DragHandleProps;
}) {
  return (
    <IconButton
      size="small"
      aria-label={`Drag ${fertilizerName} to reorder`}
      disabled={reorderDisabled}
      sx={{ cursor: reorderDisabled ? "default" : "grab", p: 0.25 }}
      {...dragHandle.attributes}
      {...dragHandle.listeners}
    >
      <DragIndicatorIcon fontSize="small" />
    </IconButton>
  );
}

type SpreadsheetCellInputProps = {
  readonly inputKey: string;
  readonly value: string;
  readonly fieldError: string | null;
  readonly isFocused: boolean;
  readonly onFocus: () => void;
  readonly onChange: (value: string) => void;
  readonly onRevert: () => void;
  readonly onCommit: () => boolean;
  readonly onArrow: (direction: "left" | "right" | "up" | "down") => void;
  readonly onTab: (reverse: boolean) => void;
  readonly onSeriesPaste: (quantities: readonly number[]) => void;
  readonly onSeriesPasteError: (message: string) => void;
};

function SpreadsheetCellInput({
  inputKey,
  value,
  fieldError,
  isFocused,
  onFocus,
  onChange,
  onRevert,
  onCommit,
  onArrow,
  onTab,
  onSeriesPaste,
  onSeriesPasteError,
}: SpreadsheetCellInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const skipBlurCommitRef = useRef(false);

  useEffect(() => {
    if (isFocused) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isFocused, inputKey]);

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const parsed = parseDosageSeriesPaste(event.clipboardData.getData("text"));
    if (parsed.kind === "not-series") {
      return;
    }
    event.preventDefault();
    if (!parsed.ok) {
      onSeriesPasteError(parsed.message);
      return;
    }
    onSeriesPaste(parsed.quantities);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onRevert();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      onCommit();
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      skipBlurCommitRef.current = true;
      const committed = onCommit();
      if (committed) {
        onTab(event.shiftKey);
      }
      queueMicrotask(() => {
        skipBlurCommitRef.current = false;
      });
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onArrow("left");
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      onArrow("right");
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      onArrow("up");
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      onArrow("down");
    }
  }

  return (
    <TextField
      key={inputKey}
      value={value}
      onFocus={onFocus}
      onChange={(event) => onChange(event.target.value)}
      onPaste={handlePaste}
      onBlur={() => {
        if (skipBlurCommitRef.current) {
          return;
        }
        onCommit();
      }}
      onKeyDown={handleKeyDown}
      type="number"
      size="small"
      variant="standard"
      error={fieldError !== null}
      helperText={fieldError ?? undefined}
      FormHelperTextProps={
        fieldError !== null
          ? { role: "alert", sx: { fontSize: "0.65rem", m: 0, lineHeight: 1.2 } }
          : { sx: { display: "none", m: 0 } }
      }
      inputRef={inputRef}
      inputProps={{
        min: 0,
        step: "any",
        style: { textAlign: "center" },
        "aria-invalid": fieldError !== null ? true : undefined,
      }}
      sx={{
        width: "100%",
        px: 0.25,
        "& .MuiInput-input": { fontSize: "0.8rem", py: 0.75, minHeight: 28 },
        "& .MuiInput-underline:before": { borderBottom: isFocused ? undefined : "none" },
      }}
    />
  );
}

function navigateCell(
  model: ProgramSpreadsheetModel,
  fertilizerId: string,
  recipeId: string,
  direction: "left" | "right" | "up" | "down",
  onFocusCell: (key: string) => void,
) {
  const rowIndex = model.rows.findIndex((row) => row.fertilizerId === fertilizerId);
  const columnIndex = model.columns.findIndex((column) => column.recipeId === recipeId);
  if (rowIndex < 0 || columnIndex < 0) {
    return;
  }

  let nextRow = rowIndex;
  let nextColumn = columnIndex;
  if (direction === "left") {
    nextColumn = Math.max(0, columnIndex - 1);
  }
  if (direction === "right") {
    nextColumn = Math.min(model.columns.length - 1, columnIndex + 1);
  }
  if (direction === "up") {
    nextRow = Math.max(0, rowIndex - 1);
  }
  if (direction === "down") {
    nextRow = Math.min(model.rows.length - 1, rowIndex + 1);
  }

  const nextFertilizer = model.rows[nextRow]?.fertilizerId;
  const nextRecipe = model.columns[nextColumn]?.recipeId;
  if (nextFertilizer === undefined || nextRecipe === undefined) {
    return;
  }
  onFocusCell(draftKey(nextFertilizer, nextRecipe));
}

function navigateCellTab(
  model: ProgramSpreadsheetModel,
  fertilizerId: string,
  recipeId: string,
  reverse: boolean,
  onFocusCell: (key: string) => void,
) {
  const rowIndex = model.rows.findIndex((row) => row.fertilizerId === fertilizerId);
  const columnIndex = model.columns.findIndex((column) => column.recipeId === recipeId);
  if (rowIndex < 0 || columnIndex < 0) {
    return;
  }

  let nextRow = rowIndex;
  let nextColumn = columnIndex;

  if (!reverse) {
    if (columnIndex < model.columns.length - 1) {
      nextColumn = columnIndex + 1;
    } else if (rowIndex < model.rows.length - 1) {
      nextRow = rowIndex + 1;
      nextColumn = 0;
    }
  } else if (columnIndex > 0) {
    nextColumn = columnIndex - 1;
  } else if (rowIndex > 0) {
    nextRow = rowIndex - 1;
    nextColumn = model.columns.length - 1;
  }

  const nextFertilizer = model.rows[nextRow]?.fertilizerId;
  const nextRecipe = model.columns[nextColumn]?.recipeId;
  if (nextFertilizer === undefined || nextRecipe === undefined) {
    return;
  }
  onFocusCell(draftKey(nextFertilizer, nextRecipe));
}