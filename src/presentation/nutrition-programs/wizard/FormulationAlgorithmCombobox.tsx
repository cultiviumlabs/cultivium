import { Autocomplete, TextField } from "@mui/material";
import type { RegisteredFormulationAlgorithm } from "../../../domain/nutrition-formulation";

type FormulationAlgorithmComboboxProps = {
  readonly algorithms: readonly RegisteredFormulationAlgorithm[];
  readonly value: string;
  readonly onChange: (algorithmId: string) => void;
  readonly disabled?: boolean;
  readonly size?: "small" | "medium";
  readonly helperText?: string | null;
};

export function FormulationAlgorithmCombobox({
  algorithms,
  value,
  onChange,
  disabled = false,
  size = "medium",
  helperText = "Select how doses are calculated when candidates differ from the reference week.",
}: FormulationAlgorithmComboboxProps) {
  const selected = algorithms.find((entry) => entry.id === value);

  return (
    <Autocomplete
      fullWidth
      options={[...algorithms]}
      value={selected ?? undefined}
      disableClearable
      disabled={disabled}
      getOptionLabel={(option) => option.label}
      isOptionEqualToValue={(left, right) => left.id === right.id}
      onChange={(_event, option) => {
        if (option !== null) {
          onChange(option.id);
        }
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          size={size}
          label="Formulation algorithm"
          helperText={helperText ?? undefined}
          inputProps={{
            ...params.inputProps,
            "aria-label": "Formulation algorithm",
          }}
        />
      )}
    />
  );
}