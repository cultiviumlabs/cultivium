import { Box, Button, CircularProgress, Stack, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Link as RouterLink } from "react-router-dom";

export type FertilizerRegistrationFormActionsProps = {
  readonly formDisabled: boolean;
  readonly saveDisabled?: boolean;
  readonly isSubmitting: boolean;
  readonly saveLabel: string;
  readonly catalogUnavailableMessage?: string | null;
};

function ActionButtons({
  formDisabled,
  saveDisabled,
  isSubmitting,
  saveLabel,
}: Pick<
  FertilizerRegistrationFormActionsProps,
  "formDisabled" | "saveDisabled" | "isSubmitting" | "saveLabel"
>) {
  const saveBlocked = saveDisabled ?? formDisabled;

  return (
    <Stack
      direction={{ xs: "column-reverse", sm: "row" }}
      spacing={2}
      justifyContent="flex-end"
      sx={{ width: "100%" }}
    >
      <Button component={RouterLink} to="/fertilizers" disabled={formDisabled}>
        Cancel
      </Button>
      <Button
        type="submit"
        variant="contained"
        disabled={saveBlocked}
        aria-busy={isSubmitting}
        startIcon={
          isSubmitting ? (
            <CircularProgress size={16} color="inherit" aria-hidden />
          ) : undefined
        }
      >
        {isSubmitting ? "Saving…" : saveLabel}
      </Button>
    </Stack>
  );
}

export function FertilizerRegistrationFormActions({
  formDisabled,
  saveDisabled,
  isSubmitting,
  saveLabel,
  catalogUnavailableMessage = null,
}: FertilizerRegistrationFormActionsProps) {
  const theme = useTheme();
  const isNarrowViewport = useMediaQuery(theme.breakpoints.down("md"));

  const catalogHint =
    catalogUnavailableMessage !== null ? (
      <Typography variant="body2" color="text.secondary" role="status" textAlign="right">
        {catalogUnavailableMessage}
      </Typography>
    ) : null;

  return (
    <>
      <Stack
        spacing={1}
        alignItems="flex-end"
        sx={{ display: { xs: "none", md: "flex" }, width: "100%" }}
      >
        {!isNarrowViewport ? catalogHint : null}
        <ActionButtons
          formDisabled={formDisabled}
          saveDisabled={saveDisabled}
          isSubmitting={isSubmitting}
          saveLabel={saveLabel}
        />
      </Stack>

      <Box
        component="footer"
        aria-label="Form actions"
        sx={{
          display: { xs: "block", md: "none" },
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: (theme) => theme.zIndex.appBar,
          bgcolor: "background.paper",
          borderTop: 1,
          borderColor: "divider",
          boxShadow: 2,
          px: 2,
          pt: 1.5,
          pb: "calc(12px + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <Stack spacing={1}>
          {isNarrowViewport ? catalogHint : null}
          <ActionButtons
            formDisabled={formDisabled}
            saveDisabled={saveDisabled}
            isSubmitting={isSubmitting}
            saveLabel={saveLabel}
          />
        </Stack>
      </Box>

      <Box aria-hidden sx={{ display: { xs: "block", md: "none" }, height: 112, flexShrink: 0 }} />
    </>
  );
}