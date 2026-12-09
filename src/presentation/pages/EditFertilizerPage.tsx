import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { ApplicationError } from "../../application/shared/application-error";
import { FertilizerApplicationErrorCode } from "../../application/fertilizers/fertilizer-errors";
import type { FertilizerPrice } from "../../domain/fertilizer-prices/fertilizer-price";
import type { FertilizerPriceAvailability } from "../../domain/fertilizer-prices/fertilizer-price-availability";
import type { Nutrient } from "../../domain/nutrients/nutrient";
import { useAppServices } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import { FertilizerRegistrationFormActions } from "../fertilizers/fertilizer-registration-form-actions";
import {
  FertilizerRegistrationFormFields,
  type FertilizerRegistrationFormFieldsHandle,
} from "../fertilizers/fertilizer-registration-form-fields";
import {
  buildNutrientCompositionFormRows,
  buildUpdateFertilizerWithCompositionsInput,
  emptyFertilizerDetailsFormState,
  mapCompositionsToDraftLines,
  mapFertilizerToDetailsForm,
  resolveSubmitFieldErrors,
  updateNutrientCompositionRow,
  validateFertilizerDetailsForm,
  validateNutrientCompositionRows,
  type FertilizerDetailsFieldErrors,
  type FertilizerDetailsFormState,
  type NutrientCompositionFormRow,
  type NutrientCompositionRowErrors,
} from "../fertilizers/new-fertilizer-form-model";
import {
  buildRegisterFertilizerPriceInput,
  emptyFertilizerPriceFormState,
  validateFertilizerPriceForm,
  type FertilizerPriceFieldErrors,
  type FertilizerPriceFormState,
} from "../fertilizers/fertilizer-price-form-model";

type PageLoadState = "loading" | "ready" | "not-found" | "error";

export function EditFertilizerPage() {
  const navigate = useNavigate();
  const { id: fertilizerId } = useParams<{ id: string }>();
  const { fertilizers, fertilizerCompositions, fertilizerPrices, nutrients } = useAppServices();

  const [details, setDetails] = useState<FertilizerDetailsFormState>(emptyFertilizerDetailsFormState);
  const [detailsErrors, setDetailsErrors] = useState<FertilizerDetailsFieldErrors>({});
  const [nutrientRows, setNutrientRows] = useState<readonly NutrientCompositionFormRow[]>([]);
  const [nutrientRowErrors, setNutrientRowErrors] = useState<NutrientCompositionRowErrors>({});

  const [catalogNutrients, setCatalogNutrients] = useState<readonly Nutrient[]>([]);
  const [loadState, setLoadState] = useState<PageLoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadAttempt, setReloadAttempt] = useState(0);

  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [compositionSectionMessage, setCompositionSectionMessage] = useState<string | null>(null);
  const [priceSectionMessage, setPriceSectionMessage] = useState<string | null>(null);
  const [priceHistory, setPriceHistory] = useState<readonly FertilizerPrice[]>([]);
  const [vigentePrice, setVigentePrice] = useState<FertilizerPriceAvailability>({ status: "ABSENT" });
  const [priceForm, setPriceForm] = useState<FertilizerPriceFormState>(emptyFertilizerPriceFormState);
  const [priceErrors, setPriceErrors] = useState<FertilizerPriceFieldErrors>({});
  const [isRegisteringPrice, setIsRegisteringPrice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationStatusMessage, setValidationStatusMessage] = useState<string | null>(null);

  const registrationFieldsRef = useRef<FertilizerRegistrationFormFieldsHandle>(null);

  const loadPageData = useCallback(async () => {
    if (fertilizerId === undefined) {
      setLoadState("not-found");
      return;
    }

    setLoadState("loading");
    setLoadError(null);
    try {
      const [fertilizer, listedNutrients, compositions, prices, vigente] = await Promise.all([
        fertilizers.get(fertilizerId),
        nutrients.list(),
        fertilizerCompositions.listByFertilizer(fertilizerId),
        fertilizerPrices.listByFertilizer(fertilizerId),
        fertilizerPrices.resolveVigente({ fertilizerId }),
      ]);
      const compositionLines = mapCompositionsToDraftLines(compositions, listedNutrients);
      setCatalogNutrients(listedNutrients);
      setDetails(mapFertilizerToDetailsForm(fertilizer));
      setNutrientRows(buildNutrientCompositionFormRows(listedNutrients, compositionLines));
      setDetailsErrors({});
      setNutrientRowErrors({});
      setPriceHistory(prices);
      setVigentePrice(vigente);
      setPriceForm(emptyFertilizerPriceFormState(fertilizer.physicalState));
      setPriceErrors({});
      setPriceSectionMessage(null);
      setLoadState("ready");
    } catch (error) {
      if (
        error instanceof ApplicationError &&
        error.code === FertilizerApplicationErrorCode.NOT_FOUND
      ) {
        setLoadState("not-found");
        return;
      }
      setLoadError(getUserFacingErrorMessage(error));
      setLoadState("error");
    }
  }, [fertilizerCompositions, fertilizerId, fertilizerPrices, fertilizers, nutrients]);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData, reloadAttempt]);

  const formDisabled = isSubmitting || isRegisteringPrice;

  const handleRegisterPrice = async () => {
    if (fertilizerId === undefined) {
      return;
    }
    const errors = validateFertilizerPriceForm(priceForm);
    setPriceErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsRegisteringPrice(true);
    setPriceSectionMessage(null);
    try {
      await fertilizerPrices.register(buildRegisterFertilizerPriceInput(fertilizerId, priceForm));
      const [prices, vigente] = await Promise.all([
        fertilizerPrices.listByFertilizer(fertilizerId),
        fertilizerPrices.resolveVigente({ fertilizerId }),
      ]);
      setPriceHistory(prices);
      setVigentePrice(vigente);
      setPriceForm(emptyFertilizerPriceFormState(details.physicalState));
      setPriceErrors({});
    } catch (error) {
      setPriceSectionMessage(getUserFacingErrorMessage(error));
    } finally {
      setIsRegisteringPrice(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormMessage(null);
    setCompositionSectionMessage(null);
    setValidationStatusMessage(null);

    const nextDetailsErrors = validateFertilizerDetailsForm(details);
    const nextNutrientErrors = validateNutrientCompositionRows(nutrientRows, catalogNutrients);
    setDetailsErrors(nextDetailsErrors);
    setNutrientRowErrors(nextNutrientErrors);

    if (
      Object.keys(nextDetailsErrors).length > 0 ||
      Object.keys(nextNutrientErrors).length > 0
    ) {
      setValidationStatusMessage("The form has errors. Focus moved to the first problem.");
      registrationFieldsRef.current?.focusFirstValidationError(
        nextDetailsErrors,
        nextNutrientErrors,
        nutrientRows,
      );
      return;
    }

    if (fertilizerId === undefined) {
      return;
    }

    setIsSubmitting(true);
    try {
      const input = buildUpdateFertilizerWithCompositionsInput(details, nutrientRows);
      await fertilizers.updateWithCompositions(fertilizerId, input);
      navigate("/fertilizers", {
        state: { flashMessage: "Fertilizer changes were saved." },
      });
    } catch (error) {
      const mapped = resolveSubmitFieldErrors(error);
      if (mapped.detailsErrors !== undefined) {
        setDetailsErrors((current) => ({ ...current, ...mapped.detailsErrors }));
      }
      if (mapped.compositionMessage !== undefined) {
        setCompositionSectionMessage(mapped.compositionMessage);
      }
      if (mapped.formMessage !== undefined) {
        setFormMessage(mapped.formMessage);
      } else if (
        mapped.detailsErrors === undefined &&
        mapped.compositionMessage === undefined
      ) {
        setFormMessage(getUserFacingErrorMessage(error));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadState === "loading") {
    return (
      <Stack spacing={2} alignItems="center" role="status" aria-live="polite" sx={{ py: 8 }}>
        <CircularProgress aria-label="Loading fertilizer" />
        <Typography variant="body2" color="text.secondary">
          Loading fertilizer…
        </Typography>
      </Stack>
    );
  }

  if (loadState === "not-found") {
    return (
      <Stack spacing={2} maxWidth={640}>
        <Typography variant="h1" component="h1">
          Edit fertilizer
        </Typography>
        <Alert severity="warning" role="alert">
          This fertilizer was not found. It may have been removed on another device.
        </Alert>
        <Box>
          <Button component={RouterLink} to="/fertilizers" variant="contained">
            Back to fertilizers
          </Button>
        </Box>
      </Stack>
    );
  }

  if (loadState === "error") {
    return (
      <Stack spacing={2} maxWidth={640}>
        <Typography variant="h1" component="h1">
          Edit fertilizer
        </Typography>
        <Alert severity="error" role="alert">
          {loadError ?? "Could not load this fertilizer."}
        </Alert>
        <Stack direction="row" spacing={2}>
          <Button variant="contained" onClick={() => setReloadAttempt((value) => value + 1)}>
            Try again
          </Button>
          <Button component={RouterLink} to="/fertilizers">
            Back to fertilizers
          </Button>
        </Stack>
      </Stack>
    );
  }

  return (
    <Stack spacing={3} component="form" onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
      <Box>
        <Typography variant="h1" component="h1" gutterBottom>
          Edit fertilizer
        </Typography>
        <Typography variant="body1" color="text.secondary" maxWidth={720}>
          Update fertilizer details and optional mass/mass nutrient composition (% m/m). Solids use
          grams for package quantity; liquids use milliliters for volume and grams for net weight.
          Clearing a percentage removes that nutrient from the saved composition on submit.
        </Typography>
      </Box>

      {formMessage !== null ? (
        <Alert severity="error" role="alert">
          {formMessage}
        </Alert>
      ) : null}

      {validationStatusMessage !== null ? (
        <Box role="status" aria-live="polite" sx={{ position: "absolute", left: -9999, width: 1 }}>
          {validationStatusMessage}
        </Box>
      ) : null}

      {isSubmitting ? (
        <Box role="status" aria-live="polite" sx={{ position: "absolute", left: -9999, width: 1 }}>
          Saving fertilizer…
        </Box>
      ) : null}

      <FertilizerRegistrationFormFields
        ref={registrationFieldsRef}
        details={details}
        detailsErrors={detailsErrors}
        onDetailsChange={(patch) => {
          setDetails((current) => ({ ...current, ...patch }));
          setFormMessage(null);
          setValidationStatusMessage(null);
        }}
        onClearDetailsError={(field) =>
          setDetailsErrors((current) => ({ ...current, [field]: undefined }))
        }
        nutrientRows={nutrientRows}
        nutrientRowErrors={nutrientRowErrors}
        onNutrientRowChange={(nutrientId, patch) => {
          setNutrientRows((current) => updateNutrientCompositionRow(current, nutrientId, patch));
          setNutrientRowErrors((current) => ({
            ...current,
            [nutrientId]: undefined,
          }));
          setCompositionSectionMessage(null);
          setValidationStatusMessage(null);
        }}
        compositionSectionMessage={compositionSectionMessage}
        nutrientsLoading={false}
        nutrientsError={null}
        onRetryLoadNutrients={() => void loadPageData()}
        formDisabled={formDisabled}
        catalogNutrients={catalogNutrients}
        priceSection={{
          priceForm,
          priceErrors,
          onPriceFormChange: (patch) => setPriceForm((current) => ({ ...current, ...patch })),
          onClearPriceError: (field) =>
            setPriceErrors((current) => ({ ...current, [field]: undefined })),
          priceSectionMessage,
          vigentePrice,
          priceHistory,
          onRegisterPrice: () => void handleRegisterPrice(),
          isRegisteringPrice,
        }}
      />

      <FertilizerRegistrationFormActions
        formDisabled={formDisabled}
        isSubmitting={isSubmitting}
        saveLabel="Save changes"
      />
    </Stack>
  );
}