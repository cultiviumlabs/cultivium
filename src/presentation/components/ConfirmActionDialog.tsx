import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";

export type ConfirmActionDialogProps = {
  readonly open: boolean;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly confirmColor?: "primary" | "error" | "inherit" | "secondary" | "success" | "info" | "warning";
  readonly secondaryConfirmLabel?: string;
  readonly secondaryConfirmColor?: "primary" | "error" | "inherit" | "secondary" | "success" | "info" | "warning";
  readonly isConfirming?: boolean;
  readonly onConfirm: () => void;
  readonly onSecondaryConfirm?: () => void;
  readonly onCancel: () => void;
};

export function ConfirmActionDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmColor = "primary",
  secondaryConfirmLabel,
  secondaryConfirmColor = "primary",
  isConfirming = false,
  onConfirm,
  onSecondaryConfirm,
  onCancel,
}: ConfirmActionDialogProps) {
  return (
    <Dialog open={open} onClose={isConfirming ? undefined : onCancel} aria-labelledby="confirm-dialog-title">
      <DialogTitle id="confirm-dialog-title">{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{description}</DialogContentText>
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap", gap: 1 }}>
        <Button onClick={onCancel} disabled={isConfirming}>
          {cancelLabel}
        </Button>
        {secondaryConfirmLabel !== undefined && onSecondaryConfirm !== undefined ? (
          <Button
            onClick={onSecondaryConfirm}
            color={secondaryConfirmColor}
            variant="contained"
            disabled={isConfirming}
          >
            {isConfirming ? "Working…" : secondaryConfirmLabel}
          </Button>
        ) : null}
        <Button onClick={onConfirm} color={confirmColor} variant="contained" disabled={isConfirming}>
          {isConfirming ? "Working…" : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}