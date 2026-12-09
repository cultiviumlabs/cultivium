import { Alert, Box, Stack, Typography } from "@mui/material";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Nutrient } from "../../domain/nutrients/nutrient";
import { useAppServices } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import { FertilizerRegistrationFormActions } from "../fertilizers/fertilizer-registration-form-actions";
import {
  FertilizerRegistrationFormFields,
  type FertilizerRegistrationFormFieldsHandle,
} from "../fertilizers/fertilizer-registration-form-fields";
import {
  buildCreateFertilizerWithCompositionsInput,
  buildNutrientCompositionFormRows,
  emptyFertilizerDetailsFormState,
  resolveSubmitFieldErrors,
  updateNutrientCompositionRow,
  validateFertilizerDetailsForm,
  validateNutrientCompositionRows,
  type FertilizerDetailsFieldErrors,
  type FertilizerDetailsFormState,
  type NutrientCompositionFormRow,
  type NutrientCompositionRowErrors,
} from "../fertilizers/new-fertilizer-form-model";

export function NewFertilizerPage() {
  const navigate = useNavigate();
  const { fertilizers, nutrients } = useAppServices();

  const [details, setDetails] = useState<FertilizerDetailsFormState>(emptyFertilizerDetailsFormState);
  const [detailsErrors, setDetailsErrors] = useState<FertilizerDetailsFieldErrors>({});
  const [nutrientRows, setNutrientRows] = useState<readonly NutrientCompositionFormRow[]>([]);
  const [nutrientRowErrors, setNutrientRowErrors] = useState<NutrientCompositionRowErrors>({});

  const [catalogNutrients, setCatalogNutrients] = useState<readonly Nutrient[]>([]);
  const [isLoadingNutrients, setIsLoadingNutrients] = useState(true);
  const [nutrientsError, setNutrientsError] = useState<string | null>(null);

  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [compositionSectionMessage, setCompositionSectionMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationStatusMessage, setValidationStatusMessage] = useState<string | null>(null);

  const registrationFieldsRef = useRef<FertilizerRegistrationFormFieldsHandle>(null);

  const loadNutrients = useCallback(async () => {
    setIsLoadingNutrients(true);
    setNutrientsError(null);
    try {
      const listed = await nutrients.list();
      setCatalogNutrients(listed);
      setNutrientRows(buildNutrientCompositionFormRows(listed));
    } catch (error) {
      setCatalogNutrients([]);
      setNutrientRows([]);
      setNutrientsError(getUserFacingErrorMessage(error));
    } finally {
      setIsLoadingNutrients(false);
    }
  }, [nutrients]);

  useEffect(() => {
    void loadNutrients();
  }, [loadNutrients]);

  const formDisabled = isSubmitting;
  const catalogUnavailable = nutrientsError !== null;
  const saveDisabled = formDisabled || isLoadingNutrients || catalogUnavailable;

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

    setIsSubmitting(true);
    try {
      const input = buildCreateFertilizerWithCompositionsInput(details, nutrientRows);
      await fertilizers.createWithCompositions(input);
      const createdName = details.name.trim();
      navigate("/fertilizers", {
        state: {
          flashMessage: `"${createdName}" was added to the library.`,
        },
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

  const catalogUnavailableMessage = catalogUnavailable
    ? "Saving is unavailable until the nutrient catalog loads. Use Try again in the Nutrients section."
    : null;

  return (
    <Stack
      spacing={3}
      component="form"
      onSubmit={handleSubmit}
      noValidate
      aria-busy={isSubmitting}
    >
      <Box>
        <Typography variant="h1" component="h1" gutterBottom>
          Add fertilizer
        </Typography>
        <Typography variant="body1" color="text.secondary" maxWidth={720}>
          Register a fertilizer product. Solids use package quantity in grams (g) with net weight
          synchronized automatically; liquids use milliliters (mL) for package volume and grams for net
          weight. Nutrient composition is optional and expressed as mass/mass percent (% m/m); only
          values greater than zero are stored.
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
        nutrientsLoading={isLoadingNutrients}
        nutrientsError={nutrientsError}
        onRetryLoadNutrients={() => void loadNutrients()}
        formDisabled={formDisabled}
        catalogNutrients={catalogNutrients}
      />

      <FertilizerRegistrationFormActions
        formDisabled={formDisabled}
        saveDisabled={saveDisabled}
        isSubmitting={isSubmitting}
        saveLabel="Save fertilizer"
        catalogUnavailableMessage={catalogUnavailableMessage}
      />
    </Stack>
  );
}