import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import RemoveCircleOutlineIcon from "@mui/icons-material/RemoveCircleOutline";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import type { NutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import type { Nutrient } from "../../domain/nutrients/nutrient";
import {
  DEFAULT_ZERO_DOSE_THRESHOLD,
  NNLS_ALGORITHM_ID,
  NNLS_ZERO_DOSE_THRESHOLD_PARAM,
} from "../../domain/nutrition-formulation";
import type { WizardFormulationRunResult } from "../../application/nutrition-programs/wizard/run-wizard-formulation";
import { formatDosageQuantity } from "../format/format-display-number";
import { useAppServices } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import { FormulationAlgorithmCombobox } from "../nutrition-programs/wizard/FormulationAlgorithmCombobox";
import { buildWizardNutrientComparisonRows } from "../nutrition-programs/wizard/wizard-comparison-model";
import {
  formatNutrientAmountMg,
  formatNutrientAmountMgPerLiter,
} from "../nutrition-programs/week-nutrient-summary-model";
import {
  isProgramNameDraftSubmittable,
  normalizeProgramDescriptionForApi,
} from "../nutrition-programs/program-metadata-form-model";

const WIZARD_STEPS = [
  "Reference program",
  "Reference volume",
  "Candidate fertilizers",
  "Algorithm",
  "Results",
] as const;

function parsePositiveVolume(value: string): number | null {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

const WIZARD_INPUT_ROW_FIELD_SX = {
  flex: "1 1 11rem",
  minWidth: "11rem",
} as const;

const WIZARD_VOLUME_FIELD_SX = {
  flex: "0 0 auto",
  width: "7.5rem",
} as const;

export function NutritionProgramWizardPage() {
  const navigate = useNavigate();
  const { nutritionPrograms, nutritionFormulation, fertilizers, nutrients } = useAppServices();

  const [programs, setPrograms] = useState<readonly NutritionProgram[]>([]);
  const [programOptionsLoading, setProgramOptionsLoading] = useState(true);
  const [fertilizerOptions, setFertilizerOptions] = useState<readonly Fertilizer[]>([]);
  const [fertilizerLoading, setFertilizerLoading] = useState(true);
  const [nutrientCatalog, setNutrientCatalog] = useState<readonly Nutrient[]>([]);

  const [selectedProgram, setSelectedProgram] = useState<NutritionProgram | null>(null);
  const [wizardVolumeText, setWizardVolumeText] = useState("");
  const [candidateFertilizers, setCandidateFertilizers] = useState<Fertilizer[]>([]);
  const [algorithmId, setAlgorithmId] = useState(NNLS_ALGORITHM_ID);
  const [algorithmParams, setAlgorithmParams] = useState<Record<string, number>>({
    [NNLS_ZERO_DOSE_THRESHOLD_PARAM]: DEFAULT_ZERO_DOSE_THRESHOLD,
  });

  const [formulationRun, setFormulationRun] = useState<WizardFormulationRunResult | null>(null);
  const [inputRevision, setInputRevision] = useState(0);
  const [runRevision, setRunRevision] = useState<number | null>(null);

  const [activeStep, setActiveStep] = useState(0);
  const [previewWeekId, setPreviewWeekId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const algorithms = useMemo(() => nutritionFormulation.listAlgorithms(), [nutritionFormulation]);
  const selectedAlgorithm = algorithms.find((entry) => entry.id === algorithmId);
  const resultsStale = formulationRun !== null && runRevision !== inputRevision;

  const nutrientLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const nutrient of nutrientCatalog) {
      map.set(nutrient.id, nutrient.symbol);
    }
    return map;
  }, [nutrientCatalog]);

  const loadOptions = useCallback(async () => {
    setProgramOptionsLoading(true);
    setFertilizerLoading(true);
    setPageError(null);
    try {
      const [programList, fertilizerList, nutrientList] = await Promise.all([
        nutritionPrograms.list(),
        fertilizers.list(),
        nutrients.list(),
      ]);
      setPrograms(programList);
      setFertilizerOptions(fertilizerList.filter((entry) => !entry.isArchived));
      setNutrientCatalog(nutrientList);
    } catch (error) {
      setPageError(getUserFacingErrorMessage(error));
    } finally {
      setProgramOptionsLoading(false);
      setFertilizerLoading(false);
    }
  }, [fertilizers, nutrients, nutritionPrograms]);

  useEffect(() => {
    void loadOptions();
  }, [loadOptions]);

  const invalidateResults = useCallback(() => {
    setInputRevision((value) => value + 1);
  }, []);

  const handleSelectProgram = (program: NutritionProgram | null) => {
    setSelectedProgram(program);
    if (program !== null) {
      setWizardVolumeText(String(program.referenceVolume));
    }
    invalidateResults();
  };

  const wizardVolumeLiters = parsePositiveVolume(wizardVolumeText);
  const previewWeek =
    formulationRun?.weeks.find((week) => week.weekId === previewWeekId) ??
    formulationRun?.weeks[0];

  const comparisonRows =
    previewWeek !== undefined && wizardVolumeLiters !== null
      ? buildWizardNutrientComparisonRows(previewWeek, wizardVolumeLiters)
      : [];

  const unsuppliedNutrientLabels = useMemo(() => {
    if (previewWeek?.result.kind !== "success") {
      return [];
    }
    return previewWeek.result.unsuppliedTargetNutrientIds.map(
      (id) => nutrientLabelById.get(id) ?? id,
    );
  }, [previewWeek, nutrientLabelById]);

  const handleCalculate = async () => {
    if (selectedProgram === null) {
      setPageError("Select a reference program.");
      return;
    }
    if (wizardVolumeLiters === null) {
      setPageError("Enter a positive reference volume for the new program.");
      return;
    }
    if (candidateFertilizers.length === 0) {
      setPageError("Select at least one candidate fertilizer.");
      return;
    }
    setIsCalculating(true);
    setPageError(null);
    try {
      const run = await nutritionFormulation.runFormulation({
        referenceProgramId: selectedProgram.id,
        wizardVolumeLiters,
        candidateFertilizerIds: candidateFertilizers.map((entry) => entry.id),
        algorithmId,
        algorithmParameters: algorithmParams,
      });
      setFormulationRun(run);
      setRunRevision(inputRevision);
      setPreviewWeekId(run.weeks[0]?.weekId ?? null);
      setActiveStep(4);
    } catch (error) {
      setPageError(getUserFacingErrorMessage(error));
    } finally {
      setIsCalculating(false);
    }
  };

  const handleOpenCreate = () => {
    if (formulationRun === null || resultsStale) {
      setPageError("Run calculation again before creating a program.");
      return;
    }
    setCreateName("");
    setCreateDescription("");
    setCreateError(null);
    setCreateOpen(true);
  };

  const handleCreateProgram = async () => {
    if (formulationRun === null || resultsStale) {
      setCreateError("Results are out of date. Calculate again.");
      return;
    }
    if (!isProgramNameDraftSubmittable(createName)) {
      setCreateError("Enter a program name.");
      return;
    }
    setIsCreating(true);
    setCreateError(null);
    try {
      const created = await nutritionFormulation.createProgramFromWizard({
        name: createName.trim(),
        description: normalizeProgramDescriptionForApi(createDescription),
        formulationRun,
        algorithmParameters: algorithmParams,
      });
      setCreateOpen(false);
      navigate(`/programs/${created.id}`);
    } catch (error) {
      setCreateError(getUserFacingErrorMessage(error));
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Stack spacing={0.5}>
        <Typography variant="h4" component="h1">
          Program formulation wizard
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Match a reference program&apos;s weekly nutrient profile for your own tank volume and fertilizer set.
        </Typography>
      </Stack>

      {pageError !== null && (
        <Alert severity="error" onClose={() => setPageError(null)}>
          {pageError}
        </Alert>
      )}

      {resultsStale && (
        <Alert severity="warning">
          Inputs changed after the last calculation. Run calculate again before creating a program.
        </Alert>
      )}

      <Stepper activeStep={activeStep} alternativeLabel>
        {WIZARD_STEPS.map((label, index) => (
          <Step key={label} completed={activeStep > index}>
            <StepLabel>{label}</StepLabel>
          </Step>
        ))}
      </Stepper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack spacing={2}>
          <Box component="section" aria-labelledby="wizard-initial-parameters-heading">
            <Typography
              id="wizard-initial-parameters-heading"
              variant="subtitle2"
              component="h2"
              sx={{ mb: 1 }}
            >
              Initial parameters
            </Typography>
            <Box
              sx={{
                display: "flex",
                flexDirection: "row",
                flexWrap: "nowrap",
                gap: 1.5,
                overflowX: "auto",
                alignItems: "flex-start",
                pt: 1.5,
                pb: 0.5,
              }}
            >
              <Autocomplete
                sx={WIZARD_INPUT_ROW_FIELD_SX}
                size="small"
                options={[...programs]}
                value={selectedProgram}
                loading={programOptionsLoading}
                getOptionLabel={(option) => option.name}
                isOptionEqualToValue={(left, right) => left.id === right.id}
                onChange={(_event, value) => {
                  handleSelectProgram(value);
                  if (value !== null) {
                    setActiveStep(1);
                  }
                }}
                renderInput={(params) => (
                  <TextField {...params} size="small" label="Reference program" />
                )}
              />

              <TextField
                sx={WIZARD_VOLUME_FIELD_SX}
                size="small"
                label="Volume (L)"
                value={wizardVolumeText}
                onChange={(event) => {
                  setWizardVolumeText(event.target.value);
                  invalidateResults();
                  setActiveStep(2);
                }}
              />

              <Autocomplete
                sx={WIZARD_INPUT_ROW_FIELD_SX}
                size="small"
                multiple
                options={fertilizerOptions}
                value={candidateFertilizers}
                loading={fertilizerLoading}
                disableCloseOnSelect
                getOptionLabel={(option) => option.name}
                isOptionEqualToValue={(left, right) => left.id === right.id}
                onChange={(_event, value) => {
                  setCandidateFertilizers(value);
                  invalidateResults();
                  setActiveStep(3);
                }}
                renderOption={(props, option, { selected }) => (
                  <li {...props}>
                    <Checkbox size="small" checked={selected} sx={{ mr: 1 }} />
                    {option.name}
                  </li>
                )}
                renderInput={(params) => (
                  <TextField {...params} size="small" label="Candidate fertilizers" />
                )}
              />

              <Box sx={WIZARD_INPUT_ROW_FIELD_SX}>
                <FormulationAlgorithmCombobox
                  algorithms={algorithms}
                  value={algorithmId}
                  size="small"
                  helperText={null}
                  onChange={(next) => {
                    setAlgorithmId(next);
                    invalidateResults();
                  }}
                />
              </Box>

              {selectedAlgorithm?.parameters.map((field) => (
                <TextField
                  key={field.id}
                  sx={WIZARD_INPUT_ROW_FIELD_SX}
                  size="small"
                  label={field.label}
                  type="number"
                  value={algorithmParams[field.id] ?? field.defaultValue}
                  onChange={(event) => {
                    const parsed = Number(event.target.value);
                    setAlgorithmParams((current) => ({
                      ...current,
                      [field.id]: Number.isFinite(parsed) ? parsed : field.defaultValue,
                    }));
                    invalidateResults();
                  }}
                  inputProps={{ min: field.min, step: "any" }}
                />
              ))}
            </Box>
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
              Targets come from the reference program&apos;s weekly deliveries. Volume defaults from
              the reference and sets batch size for the new program. Match the reference fertilizer
              set to scale by volume; extra candidates use the selected algorithm (NNLS minimizes
              error on reference nutrients).
            </Typography>
          </Box>

          <Box>
            <Button variant="contained" onClick={() => void handleCalculate()} disabled={isCalculating}>
              {isCalculating ? "Calculating..." : "Calculate formulation"}
            </Button>
          </Box>
        </Stack>
      </Paper>

      {formulationRun !== null && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack spacing={2}>
            <Typography variant="h6" component="h2">
              Results
            </Typography>
            <Typography variant="body2" color="text.secondary">
              When candidates match the reference week&apos;s dosed fertilizers, doses scale by volume ratio
              (identity path). Otherwise NNLS minimizes squared error on reference nutrients only; macronutrients
              dominate equal-weight residuals.
            </Typography>

            <Autocomplete
              options={[...formulationRun.weeks]}
              value={previewWeek}
              getOptionLabel={(option) => option.weekLabel}
              isOptionEqualToValue={(left, right) => left.weekId === right.weekId}
              onChange={(_event, value) => setPreviewWeekId(value?.weekId ?? null)}
              disableClearable
              renderInput={(params) => <TextField {...params} label="Preview week" />}
            />

            {previewWeek?.result.kind === "blocked" && (
              <Alert severity="error">
                {previewWeek.result.message}
                {previewWeek.result.unavailableNutrientIds.length > 0 && (
                  <Typography variant="body2" component="span" display="block" sx={{ mt: 1 }}>
                    Unavailable targets:{" "}
                    {previewWeek.result.unavailableNutrientIds
                      .map((id) => nutrientLabelById.get(id) ?? id)
                      .join(", ")}
                  </Typography>
                )}
              </Alert>
            )}

            {previewWeek?.result.kind === "success" && (
              <>
                <Alert severity="info" icon={<InfoOutlinedIcon />}>
                  Week path:{" "}
                  {previewWeek.result.path === "identity"
                    ? "Identity scaling (reference doses × volume ratio)"
                    : "NNLS optimization"}
                </Alert>

                {unsuppliedNutrientLabels.length > 0 && (
                  <Alert severity="warning">
                    Selected fertilizers cannot supply these reference targets at 0 mg calculated:{" "}
                    {unsuppliedNutrientLabels.join(", ")}
                  </Alert>
                )}

                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Nutrient</TableCell>
                        <TableCell align="right">Target (mg)</TableCell>
                        <TableCell align="right">Calculated (mg)</TableCell>
                        <TableCell align="right">Delta (mg)</TableCell>
                        <TableCell align="right">mg/L</TableCell>
                        <TableCell>Notes</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {comparisonRows.map((row) => (
                        <TableRow key={row.nutrientId}>
                          <TableCell>{nutrientLabelById.get(row.nutrientId) ?? row.nutrientId}</TableCell>
                          <TableCell align="right">
                            {row.targetMg === null ? "—" : formatNutrientAmountMg(row.targetMg)}
                          </TableCell>
                          <TableCell align="right">{formatNutrientAmountMg(row.calculatedMg)}</TableCell>
                          <TableCell align="right">
                            {row.deltaMg === null ? "—" : formatNutrientAmountMg(row.deltaMg)}
                          </TableCell>
                          <TableCell align="right">
                            {formatNutrientAmountMgPerLiter(row.mgPerLiter)}
                          </TableCell>
                          <TableCell>
                            {row.isUnsupplied && (
                              <Stack direction="row" spacing={0.5} alignItems="center">
                                <RemoveCircleOutlineIcon fontSize="small" aria-hidden />
                                <Typography variant="caption">
                                  Not supplied by selected fertilizers
                                </Typography>
                              </Stack>
                            )}
                            {row.isExtra && (
                              <Stack direction="row" spacing={0.5} alignItems="center">
                                <ScienceOutlinedIcon fontSize="small" aria-hidden />
                                <Typography variant="caption">Outside reference target set</Typography>
                              </Stack>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>

                <Typography variant="subtitle2">Calculated dosages (preview week)</Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Fertilizer</TableCell>
                        <TableCell align="right">Quantity</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {previewWeek.result.doses.map((dose) => (
                        <TableRow key={dose.fertilizerId}>
                          <TableCell>
                            {candidateFertilizers.find((f) => f.id === dose.fertilizerId)?.name ??
                              dose.fertilizerId}
                          </TableCell>
                          <TableCell align="right">
                            {formatDosageQuantity(dose.quantity)}{" "}
                            {dose.quantityUnit === "ML" ? "mL" : "g"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </>
            )}

            <Stack direction="row" spacing={2}>
              <Button variant="contained" onClick={handleOpenCreate} disabled={resultsStale}>
                Create program
              </Button>
              <Button component={RouterLink} to="/programs" variant="outlined">
                Back to programs
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Create program from wizard</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {createError !== null && <Alert severity="error">{createError}</Alert>}
            <TextField
              label="Program name"
              value={createName}
              onChange={(event) => setCreateName(event.target.value)}
              required
              autoFocus
            />
            <TextField
              label="Description (optional)"
              value={createDescription}
              onChange={(event) => setCreateDescription(event.target.value)}
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)} disabled={isCreating}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => void handleCreateProgram()} disabled={isCreating}>
            {isCreating ? "Creating..." : "Create"}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}