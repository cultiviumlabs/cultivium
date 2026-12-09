import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useAppServices } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import { NutrientFormFields } from "../nutrients/nutrient-form-fields";
import {
  buildCreateNutrientInput,
  emptyNutrientFormState,
  resolveNutrientSubmitErrors,
  validateNutrientCreateForm,
  type NutrientFormFieldErrors,
  type NutrientFormState,
} from "../nutrients/nutrient-form-model";

export function NewNutrientPage() {
  const navigate = useNavigate();
  const { nutrients } = useAppServices();
  const [values, setValues] = useState<NutrientFormState>(emptyNutrientFormState);
  const [fieldErrors, setFieldErrors] = useState<NutrientFormFieldErrors>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formDisabled = isSubmitting;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormMessage(null);
    const nextErrors = validateNutrientCreateForm(values);
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await nutrients.create(buildCreateNutrientInput(values));
      navigate("/nutrients", {
        state: { flashMessage: `"${created.name}" was added to the library.` },
      });
    } catch (error) {
      const mapped = resolveNutrientSubmitErrors(error);
      if (mapped.fieldErrors !== undefined) {
        setFieldErrors((current) => ({ ...current, ...mapped.fieldErrors }));
      }
      setFormMessage(mapped.formMessage ?? getUserFacingErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Stack spacing={3} component="form" onSubmit={handleSubmit} noValidate>
      <Box>
        <Typography variant="h1" component="h1" gutterBottom>
          Add nutrient
        </Typography>
        <Typography variant="body1" color="text.secondary" maxWidth={720}>
          Register a chemical element for fertilizer composition declarations. Atomic mass is taken
          from the standard reference table using the symbol you enter.
        </Typography>
      </Box>

      {formMessage !== null ? (
        <Alert severity="error" role="alert">
          {formMessage}
        </Alert>
      ) : null}

      <NutrientFormFields
        mode="create"
        values={values}
        fieldErrors={fieldErrors}
        formDisabled={formDisabled}
        onChange={(patch) => {
          setValues((current) => ({ ...current, ...patch }));
          setFormMessage(null);
        }}
        onClearFieldError={(field) =>
          setFieldErrors((current) => ({ ...current, [field]: undefined }))
        }
      />

      <Stack direction={{ xs: "column-reverse", sm: "row" }} spacing={2} justifyContent="flex-end">
        <Button component={RouterLink} to="/nutrients" disabled={formDisabled}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={formDisabled}>
          {isSubmitting ? "Saving…" : "Save nutrient"}
        </Button>
      </Stack>

      {isSubmitting ? (
        <Box role="status" aria-live="polite" sx={{ display: "flex", justifyContent: "center" }}>
          <CircularProgress aria-label="Saving nutrient" />
        </Box>
      ) : null}
    </Stack>
  );
}