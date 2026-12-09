import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useState } from "react";
import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import { FERTILIZER_PHYSICAL_STATE_LABELS } from "../fertilizers/new-fertilizer-form-model";
import { filterFertilizersBySearchName } from "./program-fertilizer-picker-model";

type AddFertilizerToProgramDialogProps = {
  readonly open: boolean;
  readonly options: readonly Fertilizer[];
  readonly optionsLoading: boolean;
  readonly optionsError: string | null;
  readonly onClose: () => void;
  readonly onConfirm: (fertilizerId: string) => void;
};

export function AddFertilizerToProgramDialog({
  open,
  options,
  optionsLoading,
  optionsError,
  onClose,
  onConfirm,
}: AddFertilizerToProgramDialogProps) {
  const [selected, setSelected] = useState<Fertilizer | null>(null);
  const [inputValue, setInputValue] = useState("");

  useEffect(() => {
    if (!open) {
      setSelected(null);
      setInputValue("");
    }
  }, [open]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Add fertilizer to program</DialogTitle>
      <DialogContent>
        {optionsError !== null && (
          <Alert severity="error" sx={{ mt: 1, mb: 2 }}>
            {optionsError}
          </Alert>
        )}
        <Autocomplete
          options={[...options]}
          value={selected}
          inputValue={inputValue}
          onInputChange={(_event, newInputValue) => setInputValue(newInputValue)}
          onChange={(_event, newValue) => setSelected(newValue)}
          loading={optionsLoading}
          disabled={optionsError !== null}
          getOptionLabel={(option) => option.name}
          isOptionEqualToValue={(left, right) => left.id === right.id}
          filterOptions={(choices, state) =>
            filterFertilizersBySearchName(choices, state.inputValue)
          }
          noOptionsText="No fertilizers match your search."
          loadingText="Loading fertilizers..."
          renderInput={(params) => (
            <TextField
              {...params}
              label="Fertilizer"
              placeholder="Search by name"
              sx={{ mt: 1 }}
              inputProps={{
                ...params.inputProps,
                "aria-label": "Fertilizer",
              }}
            />
          )}
          renderOption={(props, option) => {
            const { key, ...rest } = props;
            const secondaryParts = [FERTILIZER_PHYSICAL_STATE_LABELS[option.physicalState]];
            if (option.description !== undefined && option.description.trim().length > 0) {
              secondaryParts.push(option.description.trim());
            }
            return (
              <li key={key} {...rest}>
                <Stack spacing={0.25} sx={{ py: 0.25 }}>
                  <Typography variant="body2">{option.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {secondaryParts.join(" · ")}
                  </Typography>
                </Stack>
              </li>
            );
          }}
        />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          All week cells will start at 0 for this fertilizer.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={selected === null || optionsLoading || optionsError !== null}
          onClick={() => {
            if (selected === null) {
              return;
            }
            onConfirm(selected.id);
          }}
        >
          Add
        </Button>
      </DialogActions>
    </Dialog>
  );
}