import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useCallback, useEffect, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { ApplicationError } from "../../application/shared/application-error";
import { NutrientApplicationErrorCode } from "../../application/nutrients/nutrient-errors";
import { useAppServices } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import { formatNutrientStatus } from "../nutrients/nutrient-list-model";
import { NutrientFormFields } from "../nutrients/nutrient-form-fields";
import {
  buildUpdateNutrientInput,
  emptyNutrientFormState,
  mapNutrientToForm,
  resolveNutrientSubmitErrors,
  validateNutrientEditForm,
  type NutrientFormFieldErrors,
  type NutrientFormState,
} from "../nutrients/nutrient-form-model";

type PageLoadState = "loading" | "ready" | "not-found" | "error";

export function EditNutrientPage() {
  const navigate = useNavigate();
  const { id: nutrientId } = useParams<{ id: string }>();
  const { nutrients } = useAppServices();

  const [values, setValues] = useState<NutrientFormState>(emptyNutrientFormState);
  const [fieldErrors, setFieldErrors] = useState<NutrientFormFieldErrors>({});
  const [isArchived, setIsArchived] = useState(false);
  const [loadState, setLoadState] = useState<PageLoadState>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadAttempt, setReloadAttempt] = useState(0);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadPageData = useCallback(async () => {
    if (nutrientId === undefined) {
      setLoadState("not-found");
      return;
    }

    setLoadState("loading");
    setLoadError(null);
    try {
      const nutrient = await nutrients.get(nutrientId);
      setValues(mapNutrientToForm(nutrient));
      setIsArchived(nutrient.isArchived);
      setLoadState("ready");
    } catch (error) {
      if (
        error instanceof ApplicationError &&
        error.code === NutrientApplicationErrorCode.NOT_FOUND
      ) {
        setLoadState("not-found");
        return;
      }
      setLoadError(getUserFacingErrorMessage(error));
      setLoadState("error");
    }
  }, [nutrientId, nutrients]);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData, reloadAttempt]);

  const formDisabled = isSubmitting || loadState !== "ready";

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || nutrientId === undefined) {
      return;
    }

    setFormMessage(null);
    const nextErrors = validateNutrientEditForm(values);
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await nutrients.update(nutrientId, buildUpdateNutrientInput(values));
      navigate("/nutrients", {
        state: { flashMessage: `Changes to "${updated.name}" were saved.` },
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

  if (loadState === "loading") {
    return (
      <Stack spacing={2} alignItems="center" role="status" aria-live="polite" aria-busy="true" sx={{ py: 6 }}>
        <CircularProgress aria-label="Loading nutrient" />
        <Typography variant="body2" color="text.secondary">
          Loading nutrient…
        </Typography>
      </Stack>
    );
  }

  if (loadState === "not-found") {
    return (
      <Stack spacing={2} maxWidth={640}>
        <Typography variant="h1" component="h1">
          Edit nutrient
        </Typography>
        <Alert severity="warning" role="alert">
          This nutrient was not found. It may have been removed on another device.
        </Alert>
        <Box>
          <Button component={RouterLink} to="/nutrients" variant="contained">
            Back to nutrients
          </Button>
        </Box>
      </Stack>
    );
  }

  if (loadState === "error") {
    return (
      <Stack spacing={2} maxWidth={640}>
        <Typography variant="h1" component="h1">
          Edit nutrient
        </Typography>
        <Alert severity="error" role="alert">
          {loadError ?? "Could not load this nutrient."}
        </Alert>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <Button variant="contained" onClick={() => setReloadAttempt((value) => value + 1)}>
            Try again
          </Button>
          <Button component={RouterLink} to="/nutrients">
            Back to nutrients
          </Button>
        </Stack>
      </Stack>
    );
  }

  return (
    <Stack spacing={3} component="form" onSubmit={handleSubmit} noValidate>
      <Box>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography variant="h1" component="h1">
            Edit nutrient
          </Typography>
          <Chip
            size="small"
            label={formatNutrientStatus(isArchived)}
            color={isArchived ? "default" : "success"}
            variant={isArchived ? "filled" : "outlined"}
          />
        </Stack>
        <Typography variant="body1" color="text.secondary" maxWidth={720} sx={{ mt: 1 }}>
          Update the display name, category, or description. The chemical symbol and atomic mass stay
          fixed after creation. Use archive or restore from the nutrients list to change availability.
        </Typography>
      </Box>

      {formMessage !== null ? (
        <Alert severity="error" role="alert">
          {formMessage}
        </Alert>
      ) : null}

      <NutrientFormFields
        mode="edit"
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
          {isSubmitting ? "Saving…" : "Save changes"}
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