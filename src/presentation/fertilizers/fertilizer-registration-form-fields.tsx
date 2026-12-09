import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import type { Nutrient } from "../../domain/nutrients/nutrient";
import type { SelectChangeEvent } from "@mui/material/Select";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import { isChemicalForm } from "../../domain/fertilizer-compositions/chemical-form";
import {
  FERTILIZER_PHYSICAL_STATES,
  type FertilizerPhysicalState,
} from "../../domain/fertilizers/fertilizer-physical-state";
import { isPackageContentUnit } from "../../domain/fertilizer-prices/package-content-unit";
import { SUPPORTED_CURRENCY_CODES } from "../../domain/fertilizer-prices/currency-code";
import type { FertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import type { FertilizerPriceAvailability } from "../../domain/fertilizer-prices/fertilizer-price-availability";
import {
  CHEMICAL_FORM_LABELS,
  FERTILIZER_PHYSICAL_STATE_LABELS,
  type FertilizerDetailsFieldErrors,
  type FertilizerDetailsFormState,
  type NutrientCompositionFormRow,
  type NutrientCompositionRowErrors,
  formatNutrientRowNormalizationPreview,
  resolveAllowedChemicalForms,
  resolveNutrientRowNormalizationPreview,
  formatCompositionNumber,
} from "./new-fertilizer-form-model";
import {
  isPhosphorusSymbol,
  isPotassiumSymbol,
  splitNutrientCompositionRows,
  sumValidNutrientPercents,
} from "./fertilizer-registration-nutrient-groups";
import {
  formatFertilizerPriceRecord,
  PACKAGE_CONTENT_UNIT_CHOICES,
  PACKAGE_CONTENT_UNIT_LABELS,
  type FertilizerPriceFieldErrors,
  type FertilizerPriceFormState,
} from "./fertilizer-price-form-model";
import {
  applyPhysicalStateChangeToDetails,
  formatDerivedDensityFromDetails,
  syncSolidNetWeightFromPackage,
} from "./new-fertilizer-form-model";
import { resolveFirstFertilizerValidationFocusTarget } from "./fertilizer-registration-validation-focus";

export type FertilizerRegistrationFormFieldsHandle = {
  focusFirstValidationError: (
    detailsErrors: FertilizerDetailsFieldErrors,
    nutrientRowErrors: NutrientCompositionRowErrors,
    rows: readonly NutrientCompositionFormRow[],
  ) => void;
};

export type FertilizerRegistrationFormFieldsProps = {
  readonly details: FertilizerDetailsFormState;
  readonly detailsErrors: FertilizerDetailsFieldErrors;
  readonly onDetailsChange: (patch: Partial<FertilizerDetailsFormState>) => void;
  readonly onClearDetailsError: (field: keyof FertilizerDetailsFieldErrors) => void;
  readonly nutrientRows: readonly NutrientCompositionFormRow[];
  readonly nutrientRowErrors: NutrientCompositionRowErrors;
  readonly onNutrientRowChange: (
    nutrientId: string,
    patch: Partial<Pick<NutrientCompositionFormRow, "percent" | "chemicalForm">>,
  ) => void;
  readonly compositionSectionMessage: string | null;
  readonly nutrientsLoading: boolean;
  readonly nutrientsError: string | null;
  readonly onRetryLoadNutrients: () => void;
  readonly formDisabled: boolean;
  readonly catalogNutrients: readonly Nutrient[];
  readonly priceSection?: {
    readonly priceForm: FertilizerPriceFormState;
    readonly priceErrors: FertilizerPriceFieldErrors;
    readonly onPriceFormChange: (patch: Partial<FertilizerPriceFormState>) => void;
    readonly onClearPriceError: (field: keyof FertilizerPriceFieldErrors) => void;
    readonly priceSectionMessage: string | null;
    readonly vigentePrice: FertilizerPriceAvailability;
    readonly priceHistory: readonly FertilizerPrice[];
    readonly onRegisterPrice: () => void;
    readonly isRegisteringPrice: boolean;
  };
};

export const FertilizerRegistrationFormFields = forwardRef(function FertilizerRegistrationFormFields(
  {
    details,
    detailsErrors,
    onDetailsChange,
    onClearDetailsError,
    nutrientRows,
    nutrientRowErrors,
    onNutrientRowChange,
    compositionSectionMessage,
    nutrientsLoading,
    nutrientsError,
    onRetryLoadNutrients,
    formDisabled,
    catalogNutrients,
    priceSection,
  }: FertilizerRegistrationFormFieldsProps,
  ref: Ref<FertilizerRegistrationFormFieldsHandle>,
) {
  const packageUnitLabel = details.physicalState === "LIQUID" ? "mL" : "g";
  const derivedDensity = formatDerivedDensityFromDetails(details);
  const netWeightDisabled = details.physicalState === "SOLID" || formDisabled;
  const isLiquid = details.physicalState === "LIQUID";

  const { primaryNutrientRows, secondaryNutrientRows } = useMemo(
    () => splitNutrientCompositionRows(nutrientRows),
    [nutrientRows],
  );
  const secondaryNutrientIds = useMemo(
    () => new Set(secondaryNutrientRows.map((row) => row.nutrientId)),
    [secondaryNutrientRows],
  );
  const validPercentSum = useMemo(() => sumValidNutrientPercents(nutrientRows), [nutrientRows]);

  const [micronutrientsExpanded, setMicronutrientsExpanded] = useState(false);

  const [packageUnitReview, setPackageUnitReview] = useState<{
    readonly previousState: FertilizerPhysicalState;
    readonly nextState: FertilizerPhysicalState;
  } | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const physicalStateInputRef = useRef<HTMLInputElement>(null);
  const packageQuantityInputRef = useRef<HTMLInputElement>(null);
  const netWeightInputRef = useRef<HTMLInputElement>(null);
  const nutrientPercentInputRefs = useRef(new Map<string, HTMLInputElement>());
  const nutrientChemicalFormInputRefs = useRef(new Map<string, HTMLInputElement>());

  const focusElement = useCallback((element: HTMLElement | null | undefined) => {
    if (element === null || element === undefined) {
      return;
    }
    element.focus();
    if (typeof element.scrollIntoView === "function") {
      element.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    const secondaryHasError = secondaryNutrientRows.some(
      (row) => nutrientRowErrors[row.nutrientId] !== undefined,
    );
    if (secondaryHasError) {
      setMicronutrientsExpanded(true);
    }
  }, [nutrientRowErrors, secondaryNutrientRows]);

  const focusValidationTarget = useCallback(
    (target: ReturnType<typeof resolveFirstFertilizerValidationFocusTarget>) => {
      if (target === null) {
        return;
      }
      if (target.kind === "details") {
        switch (target.field) {
          case "name":
            focusElement(nameInputRef.current);
            return;
          case "physicalState":
            focusElement(physicalStateInputRef.current);
            return;
          case "packageQuantityValue":
            focusElement(packageQuantityInputRef.current);
            return;
          case "netWeightGrams":
            focusElement(netWeightInputRef.current);
            return;
          case "description":
            return;
          default:
            return;
        }
      }

      if (target.kind !== "nutrient") {
        return;
      }

      const focusNutrientField = () => {
        const element =
          target.field === "percent"
            ? nutrientPercentInputRefs.current.get(target.nutrientId)
            : nutrientChemicalFormInputRefs.current.get(target.nutrientId);
        focusElement(element);
      };

      if (secondaryNutrientIds.has(target.nutrientId)) {
        setMicronutrientsExpanded(true);
        queueMicrotask(() => {
          focusNutrientField();
        });
        return;
      }

      focusNutrientField();
    },
    [focusElement, secondaryNutrientIds],
  );

  useImperativeHandle(
    ref,
    () => ({
      focusFirstValidationError(detailErrors, rowErrors, rows) {
        const target = resolveFirstFertilizerValidationFocusTarget(
          detailErrors,
          rowErrors,
          rows,
        );
        focusValidationTarget(target);
      },
    }),
    [focusValidationTarget],
  );

  const renderNutrientRow = (row: NutrientCompositionFormRow) => {
    const allowedForms = resolveAllowedChemicalForms(row.nutrientSymbol);
    const rowErrors = nutrientRowErrors[row.nutrientId];
    const rowDisabled = formDisabled || row.lockedArchived;
    const normalizationPreview = resolveNutrientRowNormalizationPreview(row, catalogNutrients);
    const normalizationLabel = formatNutrientRowNormalizationPreview(normalizationPreview);
    const chemicalFormGuidance = resolveChemicalFormGuidance(row.nutrientSymbol);

    return (
      <Box
        key={row.nutrientId}
        component="li"
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: "minmax(0, 1fr) minmax(7rem, 9rem) minmax(0, 1fr)",
          },
          gap: 1,
          alignItems: "start",
          py: 0.5,
        }}
      >
        <Typography
          variant="body2"
          sx={{ alignSelf: { xs: "start", md: "center" }, fontWeight: 500 }}
          id={`nutrient-label-${row.nutrientId}`}
        >
          {row.nutrientName} ({row.nutrientSymbol})
          {row.lockedArchived ? " (archived)" : ""}
        </Typography>
        <TextField
          label="% m/m"
          aria-labelledby={`nutrient-label-${row.nutrientId}`}
          value={row.percent}
          onChange={(event) =>
            onNutrientRowChange(row.nutrientId, { percent: event.target.value })
          }
          inputRef={(element) => {
            if (element === null) {
              nutrientPercentInputRefs.current.delete(row.nutrientId);
              return;
            }
            nutrientPercentInputRefs.current.set(row.nutrientId, element);
          }}
          disabled={rowDisabled}
          error={rowErrors?.percent !== undefined}
          helperText={rowErrors?.percent ?? "Optional"}
          size="small"
          inputProps={{ inputMode: "decimal" }}
        />
        {allowedForms.length > 1 ? (
          <FormControl
            fullWidth
            size="small"
            disabled={rowDisabled}
            error={rowErrors?.chemicalForm !== undefined}
          >
            <InputLabel id={`chemical-form-${row.nutrientId}`}>Chemical form</InputLabel>
            <Select
              labelId={`chemical-form-${row.nutrientId}`}
              label="Chemical form"
              value={row.chemicalForm}
              inputRef={(element) => {
                if (element === null) {
                  nutrientChemicalFormInputRefs.current.delete(row.nutrientId);
                  return;
                }
                nutrientChemicalFormInputRefs.current.set(row.nutrientId, element);
              }}
              onChange={(event: SelectChangeEvent<string>) => {
                const value = event.target.value;
                if (isChemicalForm(value)) {
                  onNutrientRowChange(row.nutrientId, { chemicalForm: value });
                }
              }}
            >
              {allowedForms.map((form) => (
                <MenuItem key={form} value={form}>
                  {CHEMICAL_FORM_LABELS[form]}
                </MenuItem>
              ))}
            </Select>
            {rowErrors?.chemicalForm !== undefined ? (
              <FormHelperText>{rowErrors.chemicalForm}</FormHelperText>
            ) : chemicalFormGuidance !== null ? (
              <FormHelperText>{chemicalFormGuidance}</FormHelperText>
            ) : null}
          </FormControl>
        ) : (
          <Typography variant="caption" color="text.secondary" sx={{ alignSelf: "center" }}>
            {CHEMICAL_FORM_LABELS[row.chemicalForm]}
          </Typography>
        )}
        {normalizationLabel !== null ? (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ gridColumn: "1 / -1" }}
          >
            {normalizationLabel}
          </Typography>
        ) : null}
      </Box>
    );
  };

  return (
    <Stack
      direction={{ xs: "column", lg: "row" }}
      spacing={3}
      alignItems="flex-start"
      useFlexGap
    >
      <Stack spacing={3} sx={{ flex: 1, minWidth: 0, width: "100%" }}>
        <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack spacing={3}>
            <Box>
              <Typography variant="h2" component="h2" sx={{ fontSize: "1.25rem" }}>
                Fertilizer Details
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {isLiquid
                  ? "Product identity and package size. Liquids use milliliters (mL) for package volume and grams (g) for net weight."
                  : "Product identity and package size. Solids use grams (g) for package quantity; net weight stays synchronized automatically."}
              </Typography>
            </Box>

            <TextField
              label="Name"
              value={details.name}
              onChange={(event) => {
                onDetailsChange({ name: event.target.value });
                onClearDetailsError("name");
              }}
              inputRef={nameInputRef}
              required
              fullWidth
              disabled={formDisabled}
              error={detailsErrors.name !== undefined}
              helperText={detailsErrors.name}
            />

            <TextField
              label="Description"
              value={details.description}
              onChange={(event) => onDetailsChange({ description: event.target.value })}
              fullWidth
              multiline
              minRows={3}
              disabled={formDisabled}
              helperText="Optional notes about this fertilizer."
            />

            <FormControl
              fullWidth
              required
              disabled={formDisabled}
              error={detailsErrors.physicalState !== undefined}
            >
              <InputLabel id="fertilizer-physical-state-label">Physical state</InputLabel>
              <Select
                labelId="fertilizer-physical-state-label"
                label="Physical state"
                value={details.physicalState}
                inputRef={physicalStateInputRef}
                onChange={(event: SelectChangeEvent<string>) => {
                  const value = event.target.value;
                  if (!isPhysicalStateChoice(value)) {
                    return;
                  }
                  const previousState = details.physicalState;
                  const hadPackageQuantity = details.packageQuantityValue.trim().length > 0;
                  onDetailsChange(applyPhysicalStateChangeToDetails(details, value));
                  onClearDetailsError("physicalState");
                  onClearDetailsError("packageQuantityValue");
                  onClearDetailsError("netWeightGrams");
                  onClearDetailsError("waterSolubilityGramsPerLiterAt20C");
                  if (hadPackageQuantity && previousState !== value) {
                    setPackageUnitReview({ previousState, nextState: value });
                    queueMicrotask(() => {
                      focusElement(packageQuantityInputRef.current);
                    });
                  } else {
                    setPackageUnitReview(null);
                  }
                }}
              >
                {FERTILIZER_PHYSICAL_STATES.map((state) => (
                  <MenuItem key={state} value={state}>
                    {FERTILIZER_PHYSICAL_STATE_LABELS[state]}
                  </MenuItem>
                ))}
              </Select>
              {detailsErrors.physicalState !== undefined ? (
                <FormHelperText>{detailsErrors.physicalState}</FormHelperText>
              ) : (
                <FormHelperText>
                  Required. Solid products use grams; liquid products use milliliters for package
                  quantity.
                </FormHelperText>
              )}
            </FormControl>

            {packageUnitReview !== null ? (
              <Alert severity="warning" role="status">
                {formatPackageUnitReviewMessage(
                  packageUnitReview.previousState,
                  packageUnitReview.nextState,
                )}
              </Alert>
            ) : null}

            <TextField
              label={`Package quantity (${packageUnitLabel})`}
              value={details.packageQuantityValue}
              onChange={(event) => {
                const packageQuantityValue = event.target.value;
                setPackageUnitReview(null);
                onDetailsChange(syncSolidNetWeightFromPackage(details, packageQuantityValue));
                onClearDetailsError("packageQuantityValue");
                onClearDetailsError("netWeightGrams");
              }}
              inputRef={packageQuantityInputRef}
              fullWidth
              required
              disabled={formDisabled}
              error={detailsErrors.packageQuantityValue !== undefined}
              helperText={
                detailsErrors.packageQuantityValue ??
                (packageUnitReview !== null
                  ? "Confirm this value matches the product label after the unit change."
                  : isLiquid
                    ? "Required. Fill volume of the package in milliliters (mL)."
                    : "Required. Full package content in grams (g).")
              }
              inputProps={{ inputMode: "decimal" }}
            />

            <TextField
              label="Net weight (g)"
              value={details.netWeightGrams}
              onChange={(event) => {
                onDetailsChange({ netWeightGrams: event.target.value });
                onClearDetailsError("netWeightGrams");
              }}
              inputRef={netWeightInputRef}
              fullWidth
              required
              disabled={netWeightDisabled}
              error={detailsErrors.netWeightGrams !== undefined}
              helperText={
                detailsErrors.netWeightGrams ??
                (details.physicalState === "SOLID"
                  ? "Required. Synchronized with package quantity in grams."
                  : "Required. Product mass in grams, excluding packaging.")
              }
              inputProps={{ inputMode: "decimal" }}
            />

            {details.physicalState === "LIQUID" && derivedDensity !== null ? (
              <Alert severity="info" role="status">
                Derived density: {derivedDensity}
              </Alert>
            ) : null}

            <Box>
              <Typography variant="subtitle1" component="h3">
                Aqueous solution properties (optional)
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Label data for a standard dilute solution. These do not affect nutrient calculations.
              </Typography>
            </Box>

            {details.physicalState === "SOLID" ? (
              <TextField
                label="Water solubility at 20 °C (g/L)"
                value={details.waterSolubilityGramsPerLiterAt20C}
                onChange={(event) => {
                  onDetailsChange({ waterSolubilityGramsPerLiterAt20C: event.target.value });
                  onClearDetailsError("waterSolubilityGramsPerLiterAt20C");
                }}
                fullWidth
                disabled={formDisabled}
                error={detailsErrors.waterSolubilityGramsPerLiterAt20C !== undefined}
                helperText={
                  detailsErrors.waterSolubilityGramsPerLiterAt20C ??
                  "Optional. Whole number; solids only."
                }
                inputProps={{ inputMode: "numeric" }}
              />
            ) : null}

            <TextField
              label="pH (1% aqueous solution)"
              value={details.aqueousSolutionPhOnePercent}
              onChange={(event) => {
                onDetailsChange({ aqueousSolutionPhOnePercent: event.target.value });
                onClearDetailsError("aqueousSolutionPhOnePercent");
              }}
              fullWidth
              disabled={formDisabled}
              error={detailsErrors.aqueousSolutionPhOnePercent !== undefined}
              helperText={
                detailsErrors.aqueousSolutionPhOnePercent ??
                "Optional. Value from 0 to 14."
              }
              inputProps={{ inputMode: "decimal" }}
            />

            <TextField
              label="Electrical conductivity (μS/cm)"
              value={details.aqueousSolutionConductivityMicrosiemensPerCm}
              onChange={(event) => {
                onDetailsChange({
                  aqueousSolutionConductivityMicrosiemensPerCm: event.target.value,
                });
                onClearDetailsError("aqueousSolutionConductivityMicrosiemensPerCm");
              }}
              fullWidth
              disabled={formDisabled}
              error={detailsErrors.aqueousSolutionConductivityMicrosiemensPerCm !== undefined}
              helperText={
                detailsErrors.aqueousSolutionConductivityMicrosiemensPerCm ??
                "Optional. Whole number for a 1 g/L or 1 mL/L aqueous solution."
              }
              inputProps={{ inputMode: "numeric" }}
            />
          </Stack>
        </Paper>

        {priceSection !== undefined ? (
          <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={3}>
              <Box>
                <Typography variant="h2" component="h2" sx={{ fontSize: "1.25rem" }}>
                  Package pricing
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  Record what you pay for a full package. New entries are kept as history; dosage
                  costs use the price in effect on the effective date.
                </Typography>
              </Box>

              {priceSection.priceSectionMessage !== null ? (
                <Alert severity="error">{priceSection.priceSectionMessage}</Alert>
              ) : null}

              <Alert
                severity={priceSection.vigentePrice.status === "PRESENT" ? "info" : "warning"}
                role="status"
              >
                {priceSection.vigentePrice.status === "PRESENT"
                  ? `Current price: ${formatFertilizerPriceRecord(priceSection.vigentePrice.price)}`
                  : "No price on record. Cost estimates will be unavailable until you add a price."}
              </Alert>

              <Stack spacing={2}>
                <Typography variant="subtitle1" component="h3">
                  Add price record
                </Typography>
                <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                  <TextField
                    label="Package price"
                    value={priceSection.priceForm.monetaryAmount}
                    onChange={(event) => {
                      priceSection.onPriceFormChange({ monetaryAmount: event.target.value });
                      priceSection.onClearPriceError("monetaryAmount");
                    }}
                    error={priceSection.priceErrors.monetaryAmount !== undefined}
                    helperText={
                      priceSection.priceErrors.monetaryAmount ??
                      "Amount paid for the whole package."
                    }
                    disabled={formDisabled}
                    fullWidth
                    inputMode="decimal"
                  />
                  <FormControl
                    fullWidth
                    error={priceSection.priceErrors.currencyCode !== undefined}
                    disabled={formDisabled}
                  >
                    <InputLabel id="fertilizer-price-currency-label">Currency</InputLabel>
                    <Select
                      labelId="fertilizer-price-currency-label"
                      label="Currency"
                      value={priceSection.priceForm.currencyCode}
                      onChange={(event: SelectChangeEvent<string>) => {
                        priceSection.onPriceFormChange({ currencyCode: event.target.value });
                        priceSection.onClearPriceError("currencyCode");
                      }}
                    >
                      {SUPPORTED_CURRENCY_CODES.map((code) => (
                        <MenuItem key={code} value={code}>
                          {code}
                        </MenuItem>
                      ))}
                    </Select>
                    {priceSection.priceErrors.currencyCode !== undefined ? (
                      <FormHelperText>{priceSection.priceErrors.currencyCode}</FormHelperText>
                    ) : (
                      <FormHelperText>ISO 4217 code.</FormHelperText>
                    )}
                  </FormControl>
                </Stack>
                <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                  <TextField
                    label="Package content"
                    value={priceSection.priceForm.packageContent}
                    onChange={(event) => {
                      priceSection.onPriceFormChange({ packageContent: event.target.value });
                      priceSection.onClearPriceError("packageContent");
                    }}
                    error={priceSection.priceErrors.packageContent !== undefined}
                    helperText={
                      priceSection.priceErrors.packageContent ??
                      "Size of the package you paid for."
                    }
                    disabled={formDisabled}
                    fullWidth
                    inputMode="decimal"
                  />
                  <FormControl
                    fullWidth
                    error={priceSection.priceErrors.packageContentUnit !== undefined}
                    disabled={formDisabled}
                  >
                    <InputLabel id="fertilizer-price-package-unit-label">Package unit</InputLabel>
                    <Select
                      labelId="fertilizer-price-package-unit-label"
                      label="Package unit"
                      value={priceSection.priceForm.packageContentUnit}
                      onChange={(event: SelectChangeEvent<string>) => {
                        const value = event.target.value;
                        priceSection.onPriceFormChange({
                          packageContentUnit: isPackageContentUnit(value) ? value : "",
                        });
                        priceSection.onClearPriceError("packageContentUnit");
                      }}
                    >
                      {PACKAGE_CONTENT_UNIT_CHOICES.map((unit) => (
                        <MenuItem key={unit} value={unit}>
                          {PACKAGE_CONTENT_UNIT_LABELS[unit]}
                        </MenuItem>
                      ))}
                    </Select>
                    {priceSection.priceErrors.packageContentUnit !== undefined ? (
                      <FormHelperText>{priceSection.priceErrors.packageContentUnit}</FormHelperText>
                    ) : null}
                  </FormControl>
                  <TextField
                    label="Effective date"
                    type="date"
                    value={priceSection.priceForm.effectiveDate}
                    onChange={(event) => {
                      priceSection.onPriceFormChange({ effectiveDate: event.target.value });
                      priceSection.onClearPriceError("effectiveDate");
                    }}
                    error={priceSection.priceErrors.effectiveDate !== undefined}
                    helperText={
                      priceSection.priceErrors.effectiveDate ??
                      "Date from which this package price applies."
                    }
                    disabled={formDisabled}
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                  />
                </Stack>
                <TextField
                  label="Store"
                  value={priceSection.priceForm.store}
                  onChange={(event) => {
                    priceSection.onPriceFormChange({ store: event.target.value });
                  }}
                  disabled={formDisabled}
                  fullWidth
                  helperText="Optional — where you bought this package."
                />
                <Box>
                  <Button
                    type="button"
                    variant="outlined"
                    onClick={() => priceSection.onRegisterPrice()}
                    disabled={formDisabled}
                  >
                    {priceSection.isRegisteringPrice ? "Saving price…" : "Add price record"}
                  </Button>
                </Box>
              </Stack>

              <Divider />

              <Stack spacing={2}>
                <Typography variant="subtitle1" component="h3">
                  Price history ({priceSection.priceHistory.length})
                </Typography>
                {priceSection.priceHistory.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    No price records yet.
                  </Typography>
                ) : (
                  priceSection.priceHistory.map((price) => (
                    <Typography key={price.id} variant="body2">
                      {formatFertilizerPriceRecord(price)}
                    </Typography>
                  ))
                )}
              </Stack>
            </Stack>
          </Paper>
        ) : null}
      </Stack>

      <Paper
        variant="outlined"
        sx={{
          p: { xs: 2, sm: 3 },
          flex: 1,
          minWidth: 0,
          width: "100%",
          position: { lg: "sticky" },
          top: { lg: 16 },
        }}
      >
        <Stack spacing={2}>
          <Box>
            <Typography variant="h2" component="h2" sx={{ fontSize: "1.25rem" }}>
              Nutrients (% m/m)
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Optional. Enter mass/mass percentages from the product label for the whole package.
              Only values greater than zero are saved. Additional nutrients are listed under
              Micronutrients and other nutrients.
            </Typography>
          </Box>

          {compositionSectionMessage !== null ? (
            <Alert severity="error">{compositionSectionMessage}</Alert>
          ) : null}

          {validPercentSum > 100 ? (
            <Alert severity="info" role="status">
              The entered percentages add up to {formatCompositionNumber(validPercentSum)}%, which is
              above 100%. Compare the total with your product label; labels may use different
              conventions or rounding.
            </Alert>
          ) : null}

          {nutrientsLoading ? (
            <Stack spacing={1} alignItems="center" role="status" aria-live="polite" sx={{ py: 3 }}>
              <CircularProgress size={28} aria-label="Loading nutrients" />
              <Typography variant="body2" color="text.secondary">
                Loading nutrients…
              </Typography>
            </Stack>
          ) : nutrientsError !== null ? (
            <Stack spacing={2}>
              <Alert severity="error">{nutrientsError}</Alert>
              <Box>
                <Button variant="outlined" onClick={onRetryLoadNutrients} disabled={formDisabled}>
                  Try again
                </Button>
              </Box>
            </Stack>
          ) : (
            <Stack spacing={1.5}>
              <Stack component="ul" spacing={1.5} sx={{ listStyle: "none", m: 0, p: 0 }}>
                {primaryNutrientRows.map((row) => renderNutrientRow(row))}
              </Stack>
              {secondaryNutrientRows.length > 0 ? (
                <Accordion
                  expanded={micronutrientsExpanded}
                  onChange={(_event, expanded) => setMicronutrientsExpanded(expanded)}
                  disableGutters
                  sx={{
                    border: 1,
                    borderColor: "divider",
                    "&::before": { display: "none" },
                  }}
                >
                  <AccordionSummary
                    expandIcon={<ExpandMoreIcon />}
                    aria-controls="fertilizer-micronutrients-panel"
                    id="fertilizer-micronutrients-header"
                  >
                    <Typography component="span" variant="subtitle2">
                      Micronutrients and other nutrients ({secondaryNutrientRows.length})
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails id="fertilizer-micronutrients-panel">
                    <Stack component="ul" spacing={1.5} sx={{ listStyle: "none", m: 0, p: 0 }}>
                      {secondaryNutrientRows.map((row) => renderNutrientRow(row))}
                    </Stack>
                  </AccordionDetails>
                </Accordion>
              ) : null}
            </Stack>
          )}
        </Stack>
      </Paper>
    </Stack>
  );
});

function resolveChemicalFormGuidance(nutrientSymbol: string): string | null {
  if (isPhosphorusSymbol(nutrientSymbol)) {
    return "Select the form shown on the product label. It may be expressed as P or P₂O₅.";
  }
  if (isPotassiumSymbol(nutrientSymbol)) {
    return "Select the form shown on the product label. It may be expressed as K or K₂O.";
  }
  return null;
}

function formatPackageUnitReviewMessage(
  previousState: FertilizerPhysicalState,
  nextState: FertilizerPhysicalState,
): string {
  const previousUnit = previousState === "LIQUID" ? "mL" : "g";
  const nextUnit = nextState === "LIQUID" ? "mL" : "g";
  return `The package unit changed from ${previousUnit} to ${nextUnit}. The number was not converted. Review the package quantity against the product label.`;
}

function isPhysicalStateChoice(value: string): value is FertilizerPhysicalState {
  return (FERTILIZER_PHYSICAL_STATES as readonly string[]).includes(value);
}

FertilizerRegistrationFormFields.displayName = "FertilizerRegistrationFormFields";