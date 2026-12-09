import {
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
} from "@mui/material";
import type { SelectChangeEvent } from "@mui/material/Select";
import { isNutrientCategory, type NutrientCategory } from "../../domain/nutrients/category";
import {
  formatNutrientCategory,
  NUTRIENT_CATEGORIES,
} from "./nutrient-list-model";
import {
  formatAtomicMassPreview,
  type NutrientFormFieldErrors,
  type NutrientFormState,
} from "./nutrient-form-model";

export type NutrientFormFieldsProps = {
  readonly mode: "create" | "edit";
  readonly values: NutrientFormState;
  readonly fieldErrors: NutrientFormFieldErrors;
  readonly formDisabled: boolean;
  readonly onChange: (patch: Partial<NutrientFormState>) => void;
  readonly onClearFieldError: (field: keyof NutrientFormFieldErrors) => void;
};

export function NutrientFormFields({
  mode,
  values,
  fieldErrors,
  formDisabled,
  onChange,
  onClearFieldError,
}: NutrientFormFieldsProps) {
  const atomicMassHint =
    mode === "create"
      ? formatAtomicMassPreview(values.symbol)
      : `${formatAtomicMassPreview(values.symbol) ?? "—"} (from symbol at creation)`;

  const handleCategoryChange = (event: SelectChangeEvent<string>) => {
    const next = event.target.value;
    if (isNutrientCategory(next)) {
      onChange({ category: next });
      onClearFieldError("category");
    }
  };

  return (
    <Stack spacing={2.5} maxWidth={560}>
      <TextField
        label="Name"
        value={values.name}
        onChange={(event) => {
          onChange({ name: event.target.value });
          onClearFieldError("name");
        }}
        error={fieldErrors.name !== undefined}
        helperText={fieldErrors.name ?? "Display name in the nutrient library"}
        disabled={formDisabled}
        required
        autoComplete="off"
      />
      <TextField
        label="Chemical symbol"
        value={values.symbol}
        onChange={(event) => {
          onChange({ symbol: event.target.value });
          onClearFieldError("symbol");
        }}
        error={fieldErrors.symbol !== undefined}
        helperText={
          fieldErrors.symbol ??
          (mode === "edit"
            ? "Symbol cannot be changed after creation"
            : atomicMassHint ?? "Enter an IUPAC element symbol (for example N, P, Fe)")
        }
        disabled={formDisabled || mode === "edit"}
        required={mode === "create"}
        slotProps={{
          htmlInput: {
            readOnly: mode === "edit",
            "aria-readonly": mode === "edit",
          },
        }}
        autoComplete="off"
      />
      {mode === "create" && atomicMassHint !== null && fieldErrors.symbol === undefined ? (
        <TextField
          label="Atomic mass"
          value={atomicMassHint}
          disabled
          helperText="Resolved automatically from the chemical symbol"
          slotProps={{
            htmlInput: { readOnly: true, "aria-readonly": true },
          }}
        />
      ) : null}
      <FormControl
        error={fieldErrors.category !== undefined}
        disabled={formDisabled}
        required
        fullWidth
      >
        <InputLabel id="nutrient-category-label">Category</InputLabel>
        <Select
          labelId="nutrient-category-label"
          id="nutrient-category"
          label="Category"
          value={values.category}
          onChange={handleCategoryChange}
        >
          {NUTRIENT_CATEGORIES.map((category: NutrientCategory) => (
            <MenuItem key={category} value={category}>
              {formatNutrientCategory(category)}
            </MenuItem>
          ))}
        </Select>
        {fieldErrors.category !== undefined ? (
          <FormHelperText>{fieldErrors.category}</FormHelperText>
        ) : (
          <FormHelperText>Macronutrient, micronutrient, or beneficial element</FormHelperText>
        )}
      </FormControl>
      <TextField
        label="Description"
        value={values.description}
        onChange={(event) => {
          onChange({ description: event.target.value });
          onClearFieldError("description");
        }}
        error={fieldErrors.description !== undefined}
        helperText={fieldErrors.description ?? "Optional notes for your library"}
        disabled={formDisabled}
        multiline
        minRows={2}
        autoComplete="off"
      />
    </Stack>
  );
}