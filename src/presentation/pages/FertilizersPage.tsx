import SearchIcon from "@mui/icons-material/Search";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  IconButton,
  Snackbar,
  Tooltip,
} from "@mui/material";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import UnarchiveOutlinedIcon from "@mui/icons-material/UnarchiveOutlined";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SelectChangeEvent } from "@mui/material/Select";
import type { Fertilizer } from "../../domain/fertilizers/fertilizer";
import { ApplicationError } from "../../application/shared/application-error";
import { FertilizerApplicationErrorCode } from "../../application/fertilizers/fertilizer-errors";
import { ConfirmActionDialog } from "../components/ConfirmActionDialog";
import { useAppServices } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import {
  ARCHIVE_FILTER_ACTIVE,
  ARCHIVE_FILTER_ALL,
  ARCHIVE_FILTER_ARCHIVED,
  DEFAULT_FERTILIZER_ARCHIVE_FILTER,
  emptyStateMessage,
  filterFertilizers,
  formatFertilizerDerivedDensity,
  formatFertilizerPackageSummary,
  formatFertilizerRegistrationStatus,
  formatFertilizerStatus,
  isFertilizerArchiveFilter,
  resolveFertilizersEmptyState,
  type FertilizerArchiveFilter,
} from "../fertilizers/fertilizer-list-model";

type FertilizersLocationState = {
  readonly flashMessage?: string;
};

type PendingRowAction =
  | { readonly type: "archive"; readonly fertilizer: Fertilizer }
  | { readonly type: "unarchive"; readonly fertilizer: Fertilizer }
  | { readonly type: "delete"; readonly fertilizer: Fertilizer };

export function FertilizersPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { fertilizers } = useAppServices();
  const [items, setItems] = useState<readonly Fertilizer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [archiveFilter, setArchiveFilter] = useState<FertilizerArchiveFilter>(
    DEFAULT_FERTILIZER_ARCHIVE_FILTER,
  );
  const [attempt, setAttempt] = useState(0);
  const [flashMessage, setFlashMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingRowAction | null>(null);
  const [isActionRunning, setIsActionRunning] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadFertilizers = useCallback(
    async (signal: AbortSignal) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const listed = await fertilizers.list();
        if (signal.aborted) {
          return;
        }
        setItems(listed);
      } catch (error) {
        if (signal.aborted) {
          return;
        }
        setItems([]);
        setErrorMessage(getUserFacingErrorMessage(error));
      } finally {
        if (!signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [fertilizers],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadFertilizers(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadFertilizers, attempt]);

  useEffect(() => {
    const state = location.state as FertilizersLocationState | null;
    if (state?.flashMessage !== undefined) {
      setFlashMessage(state.flashMessage);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const visibleFertilizers = useMemo(
    () => filterFertilizers(items, query, archiveFilter),
    [items, query, archiveFilter],
  );

  const emptyState = useMemo(
    () => resolveFertilizersEmptyState(items, visibleFertilizers, query, archiveFilter),
    [items, visibleFertilizers, query, archiveFilter],
  );

  const handleArchiveFilterChange = (event: SelectChangeEvent<string>) => {
    const nextValue = event.target.value;
    if (isFertilizerArchiveFilter(nextValue)) {
      setArchiveFilter(nextValue);
    }
  };

  const listSummary =
    visibleFertilizers.length === items.length
      ? `${items.length} fertilizers`
      : `${visibleFertilizers.length} of ${items.length} fertilizers`;

  const runPendingAction = async () => {
    if (pendingAction === null || isActionRunning) {
      return;
    }

    setIsActionRunning(true);
    setActionError(null);
    try {
      const { fertilizer, type } = pendingAction;
      if (type === "archive") {
        await fertilizers.archive(fertilizer.id);
        setFlashMessage(`"${fertilizer.name}" was archived.`);
      } else if (type === "unarchive") {
        await fertilizers.unarchive(fertilizer.id);
        setFlashMessage(`"${fertilizer.name}" was restored.`);
      } else {
        await fertilizers.delete(fertilizer.id);
        setFlashMessage(`"${fertilizer.name}" was deleted.`);
      }
      setPendingAction(null);
      setAttempt((value) => value + 1);
    } catch (error) {
      if (
        error instanceof ApplicationError &&
        error.code === FertilizerApplicationErrorCode.IN_USE
      ) {
        setActionError(
          "This fertilizer cannot be deleted because it is used in a nutrition program or nutrition table.",
        );
      } else {
        setActionError(getUserFacingErrorMessage(error));
      }
    } finally {
      setIsActionRunning(false);
    }
  };

  const pendingDialog = (() => {
    if (pendingAction === null) {
      return null;
    }
    if (pendingAction.type === "archive") {
      return {
        title: "Archive fertilizer",
        description: `Archive "${pendingAction.fertilizer.name}"? It will stay available for reference but not for new dosages.`,
        confirmLabel: "Archive",
      };
    }
    if (pendingAction.type === "unarchive") {
      return {
        title: "Restore fertilizer",
        description: `Restore "${pendingAction.fertilizer.name}" to active use?`,
        confirmLabel: "Restore",
      };
    }
    return {
      title: "Delete fertilizer",
      description: `Permanently delete "${pendingAction.fertilizer.name}"? This cannot be undone.`,
      confirmLabel: "Delete",
    };
  })();

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        justifyContent="space-between"
        alignItems={{ sm: "flex-start" }}
      >
        <Box>
          <Typography variant="h1" component="h1" gutterBottom>
            Fertilizers
          </Typography>
          <Typography variant="body1" color="text.secondary" maxWidth={720}>
            Browse the local library of fertilizer products used in nutritional programs. Archived
            fertilizers remain available for reference.
          </Typography>
        </Box>
        <Button component={RouterLink} to="/fertilizers/new" variant="contained">
          Add fertilizer
        </Button>
      </Stack>

      <Snackbar
        open={flashMessage !== null}
        autoHideDuration={5000}
        onClose={() => setFlashMessage(null)}
        message={flashMessage ?? ""}
      />

      {actionError !== null ? (
        <Alert severity="error" role="alert" onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      ) : null}

      {isLoading ? (
        <Stack
          spacing={2}
          alignItems="center"
          role="status"
          aria-live="polite"
          aria-busy="true"
          sx={{ py: 6 }}
        >
          <CircularProgress aria-label="Loading fertilizers" />
          <Typography variant="body2" color="text.secondary">
            Loading fertilizers…
          </Typography>
        </Stack>
      ) : errorMessage !== null ? (
        <Stack spacing={2} maxWidth={640}>
          <Alert severity="error" role="alert">
            {errorMessage}
          </Alert>
          <Box>
            <Button variant="contained" onClick={() => setAttempt((value) => value + 1)}>
              Try again
            </Button>
          </Box>
        </Stack>
      ) : (
        <>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            alignItems={{ sm: "flex-start" }}
          >
            <TextField
              label="Search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              helperText="Filter by fertilizer name"
              size="small"
              fullWidth
              sx={{ maxWidth: { sm: 360 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" aria-hidden />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <FormControl size="small" sx={{ minWidth: { xs: "100%", sm: 220 } }}>
              <InputLabel id="fertilizer-archive-filter-label">Status</InputLabel>
              <Select
                labelId="fertilizer-archive-filter-label"
                id="fertilizer-archive-filter"
                label="Status"
                value={archiveFilter}
                onChange={handleArchiveFilterChange}
              >
                <MenuItem value={ARCHIVE_FILTER_ACTIVE}>Active fertilizers</MenuItem>
                <MenuItem value={ARCHIVE_FILTER_ARCHIVED}>Archived fertilizers</MenuItem>
                <MenuItem value={ARCHIVE_FILTER_ALL}>All fertilizers</MenuItem>
              </Select>
            </FormControl>
          </Stack>

          {emptyState !== "none" ? (
            <Alert severity="info" role="status">
              {emptyStateMessage(emptyState)}
            </Alert>
          ) : (
            <Stack spacing={1}>
              <Typography variant="body2" color="text.secondary" component="p">
                {listSummary}
              </Typography>
              <TableContainer component={Paper} variant="outlined" sx={{ overflowX: "auto" }}>
                <Table aria-label="Fertilizer library" size="small" sx={{ minWidth: 640 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Name</TableCell>
                      <TableCell>Description</TableCell>
                      <TableCell>Package</TableCell>
                      <TableCell>Derived density</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visibleFertilizers.map((fertilizer) => {
                      const packageLabel = formatFertilizerPackageSummary(fertilizer);
                      const densityLabel = formatFertilizerDerivedDensity(fertilizer);
                      const registrationStatus = formatFertilizerRegistrationStatus(fertilizer);
                      return (
                        <TableRow
                          key={fertilizer.id}
                          hover
                          sx={
                            fertilizer.isArchived
                              ? {
                                  bgcolor: "action.hover",
                                  "& td": { color: "text.secondary" },
                                }
                              : undefined
                          }
                        >
                          <TableCell>{fertilizer.name}</TableCell>
                          <TableCell>
                            {fertilizer.description !== undefined ? fertilizer.description : "—"}
                          </TableCell>
                          <TableCell>{packageLabel ?? "—"}</TableCell>
                          <TableCell>{densityLabel ?? "—"}</TableCell>
                          <TableCell>
                            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                              <Chip
                                size="small"
                                label={formatFertilizerStatus(fertilizer.isArchived)}
                                color={fertilizer.isArchived ? "default" : "success"}
                                variant={fertilizer.isArchived ? "filled" : "outlined"}
                              />
                              {registrationStatus !== null ? (
                                <Chip size="small" label={registrationStatus} color="warning" />
                              ) : null}
                            </Stack>
                          </TableCell>
                          <TableCell align="right">
                            <Tooltip title="Edit fertilizer">
                              <span>
                                <IconButton
                                  component={RouterLink}
                                  to={`/fertilizers/${fertilizer.id}/edit`}
                                  aria-label={`Edit ${fertilizer.name}`}
                                  size="small"
                                >
                                  <EditOutlinedIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                            {fertilizer.isArchived ? (
                              <Tooltip title="Restore fertilizer">
                                <span>
                                  <IconButton
                                    aria-label={`Restore ${fertilizer.name}`}
                                    size="small"
                                    onClick={() =>
                                      setPendingAction({ type: "unarchive", fertilizer })
                                    }
                                  >
                                    <UnarchiveOutlinedIcon fontSize="small" />
                                  </IconButton>
                                </span>
                              </Tooltip>
                            ) : (
                              <Tooltip title="Archive fertilizer">
                                <span>
                                  <IconButton
                                    aria-label={`Archive ${fertilizer.name}`}
                                    size="small"
                                    onClick={() =>
                                      setPendingAction({ type: "archive", fertilizer })
                                    }
                                  >
                                    <ArchiveOutlinedIcon fontSize="small" />
                                  </IconButton>
                                </span>
                              </Tooltip>
                            )}
                            <Tooltip title="Delete fertilizer">
                              <span>
                                <IconButton
                                  aria-label={`Delete ${fertilizer.name}`}
                                  size="small"
                                  color="error"
                                  onClick={() =>
                                    setPendingAction({ type: "delete", fertilizer })
                                  }
                                >
                                  <DeleteOutlineIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Stack>
          )}
        </>
      )}

      {pendingDialog !== null ? (
        <ConfirmActionDialog
          open
          title={pendingDialog.title}
          description={pendingDialog.description}
          confirmLabel={pendingDialog.confirmLabel}
          confirmColor={pendingAction?.type === "delete" ? "error" : "primary"}
          isConfirming={isActionRunning}
          onCancel={() => {
            if (!isActionRunning) {
              setPendingAction(null);
            }
          }}
          onConfirm={() => {
            void runPendingAction();
          }}
        />
      ) : null}
    </Stack>
  );
}