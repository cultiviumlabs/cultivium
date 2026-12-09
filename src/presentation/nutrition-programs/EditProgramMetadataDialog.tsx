import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from "@mui/material";
import { useEffect, useState, type FormEvent } from "react";
import {
  isProgramNameDraftSubmittable,
  normalizeProgramDescriptionForApi,
  programNameDraftFieldError,
} from "./program-metadata-form-model";

type EditProgramMetadataDialogProps = {
  readonly open: boolean;
  readonly initialName: string;
  readonly initialDescription: string;
  readonly isSaving: boolean;
  readonly saveError: string | null;
  readonly onClose: () => void;
  readonly onSave: (input: { name: string; description: string | null }) => void | Promise<void>;
};

export function EditProgramMetadataDialog({
  open,
  initialName,
  initialDescription,
  isSaving,
  saveError,
  onClose,
  onSave,
}: EditProgramMetadataDialogProps) {
  const [nameDraft, setNameDraft] = useState(initialName);
  const [descriptionDraft, setDescriptionDraft] = useState(initialDescription);
  const [nameFieldError, setNameFieldError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setNameDraft(initialName);
      setDescriptionDraft(initialDescription);
      setNameFieldError(null);
    }
  }, [initialDescription, initialName, open]);

  function handleClose() {
    if (isSaving) {
      return;
    }
    onClose();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const nameError = programNameDraftFieldError(nameDraft);
    if (nameError !== null) {
      setNameFieldError(nameError);
      return;
    }
    setNameFieldError(null);
    await onSave({
      name: nameDraft,
      description: normalizeProgramDescriptionForApi(descriptionDraft),
    });
  }

  const canSubmit = isProgramNameDraftSubmittable(nameDraft) && !isSaving;

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <form onSubmit={(event) => void handleSubmit(event)}>
        <DialogTitle>Edit program</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {saveError !== null && <Alert severity="error">{saveError}</Alert>}
            <TextField
              label="Program name"
              value={nameDraft}
              onChange={(event) => {
                setNameDraft(event.target.value);
                setNameFieldError(null);
              }}
              required
              autoFocus
              fullWidth
              error={nameFieldError !== null}
              helperText={nameFieldError ?? undefined}
              disabled={isSaving}
            />
            <TextField
              label="Description"
              value={descriptionDraft}
              onChange={(event) => setDescriptionDraft(event.target.value)}
              fullWidth
              multiline
              minRows={2}
              disabled={isSaving}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={!canSubmit}>
            Save
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}