import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import SearchIcon from "@mui/icons-material/Search";
import UnarchiveOutlinedIcon from "@mui/icons-material/UnarchiveOutlined";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  IconButton,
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
  Snackbar,
  Tooltip,
  Typography,
} from "@mui/material";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { SelectChangeEvent } from "@mui/material/Select";
import { ApplicationError } from "../../application/shared/application-error";
import { NutrientApplicationErrorCode } from "../../application/nutrients/nutrient-errors";
import type { Nutrient } from "../../domain/nutrients";
import { ConfirmActionDialog } from "../components/ConfirmActionDialog";
import { useAppServices } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import {
  ALL_CATEGORIES_FILTER,
  ARCHIVE_FILTER_ACTIVE,
  ARCHIVE_FILTER_ALL,
  ARCHIVE_FILTER_ARCHIVED,
  DEFAULT_NUTRIENT_ARCHIVE_FILTER,
  filterNutrients,
  formatAtomicMass,
  formatNutrientCategory,
  formatNutrientStatus,
  isNutrientArchiveFilter,
  isNutrientCategoryFilter,
  NUTRIENT_CATEGORIES,
  type NutrientArchiveFilter,
  type NutrientCategoryFilter,
} from "../nutrients/nutrient-list-model";

type NutrientsLocationState = {
  readonly flashMessage?: string;
};

type PendingNutrientAction =
  | { readonly type: "archive"; readonly nutrient: Nutrient }
  | { readonly type: "unarchive"; readonly nutrient: Nutrient }
  | { readonly type: "delete"; readonly nutrient: Nutrient };

export function NutrientsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { nutrients } = useAppServices();
  const [items, setItems] = useState<readonly Nutrient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<NutrientCategoryFilter>(ALL_CATEGORIES_FILTER);
  const [archiveFilter, setArchiveFilter] = useState<NutrientArchiveFilter>(
    DEFAULT_NUTRIENT_ARCHIVE_FILTER,
  );
  const [attempt, setAttempt] = useState(0);
  const [flashMessage, setFlashMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingNutrientAction | null>(null);
  const [isActionRunning, setIsActionRunning] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadNutrients = useCallback(
    async (signal: AbortSignal) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const listed = await nutrients.list();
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
    [nutrients],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadNutrients(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadNutrients, attempt]);

  useEffect(() => {
    const state = location.state as NutrientsLocationState | null;
    if (state?.flashMessage !== undefined) {
      setFlashMessage(state.flashMessage);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const visibleNutrients = useMemo(
    () => filterNutrients(items, query, category, archiveFilter),
    [items, query, category, archiveFilter],
  );

  const runPendingAction = async () => {
    if (pendingAction === null || isActionRunning) {
      return;
    }

    setIsActionRunning(true);
    setActionError(null);
    try {
      const { nutrient, type } = pendingAction;
      if (type === "archive") {
        await nutrients.archive(nutrient.id);
        setFlashMessage(`"${nutrient.name}" was archived.`);
      } else if (type === "unarchive") {
        await nutrients.unarchive(nutrient.id);
        setFlashMessage(`"${nutrient.name}" was restored.`);
      } else {
        await nutrients.delete(nutrient.id);
        setFlashMessage(`"${nutrient.name}" was deleted.`);
      }
      setPendingAction(null);
      setAttempt((value) => value + 1);
    } catch (error) {
      if (
        error instanceof ApplicationError &&
        error.code === NutrientApplicationErrorCode.IN_USE
      ) {
        setActionError(
          "This nutrient cannot be deleted because it is used in a fertilizer composition or nutrition program.",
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
        title: "Archive nutrient",
        description: `Archive "${pendingAction.nutrient.name}"? It will stay visible for reference but cannot be used in new composition declarations.`,
        confirmLabel: "Archive",
        confirmColor: "primary" as const,
      };
    }
    if (pendingAction.type === "unarchive") {
      return {
        title: "Restore nutrient",
        description: `Restore "${pendingAction.nutrient.name}" to active use?`,
        confirmLabel: "Restore",
        confirmColor: "primary" as const,
      };
    }
    return {
      title: "Delete nutrient",
      description: `Permanently delete "${pendingAction.nutrient.name}"? This cannot be undone.`,
      confirmLabel: "Delete",
      confirmColor: "error" as const,
    };
  })();

  const handleCategoryChange = (event: SelectChangeEvent<string>) => {
    const nextValue = event.target.value;
    if (isNutrientCategoryFilter(nextValue)) {
      setCategory(nextValue);
    }
  };

  const handleArchiveFilterChange = (event: SelectChangeEvent<string>) => {
    const nextValue = event.target.value;
    if (isNutrientArchiveFilter(nextValue)) {
      setArchiveFilter(nextValue);
    }
  };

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
            Nutrients
          </Typography>
          <Typography variant="body1" color="text.secondary" maxWidth={720}>
            Browse the local library of chemical elements used in fertilizer composition. Archived
            nutrients remain visible for reference.
          </Typography>
        </Box>
        <Button component={RouterLink} to="/nutrients/new" variant="contained">
          Add nutrient
        </Button>
      </Stack>

      <Snackbar
        open={flashMessage !== null}
        autoHideDuration={5000}
        onClose={() => setFlashMessage(null)}
        message={flashMessage ?? ""}
      />

      {isLoading ? (
        <Stack
          spacing={2}
          alignItems="center"
          role="status"
          aria-live="polite"
          aria-busy="true"
          sx={{ py: 6 }}
        >
          <CircularProgress aria-label="Loading nutrients" />
          <Typography variant="body2" color="text.secondary">
            Loading nutrients…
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
          {actionError !== null ? (
            <Alert severity="error" role="alert" onClose={() => setActionError(null)}>
              {actionError}
            </Alert>
          ) : null}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            alignItems={{ sm: "flex-start" }}
          >
            <TextField
              label="Search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              helperText="Filter by name or chemical symbol"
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
              <InputLabel id="nutrient-category-filter-label">Category</InputLabel>
              <Select
                labelId="nutrient-category-filter-label"
                id="nutrient-category-filter"
                label="Category"
                value={category}
                onChange={handleCategoryChange}
              >
                <MenuItem value={ALL_CATEGORIES_FILTER}>All categories</MenuItem>
                {NUTRIENT_CATEGORIES.map((item) => (
                  <MenuItem key={item} value={item}>
                    {formatNutrientCategory(item)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" sx={{ minWidth: { xs: "100%", sm: 220 } }}>
              <InputLabel id="nutrient-archive-filter-label">Status</InputLabel>
              <Select
                labelId="nutrient-archive-filter-label"
                id="nutrient-archive-filter"
                label="Status"
                value={archiveFilter}
                onChange={handleArchiveFilterChange}
              >
                <MenuItem value={ARCHIVE_FILTER_ACTIVE}>Active nutrients</MenuItem>
                <MenuItem value={ARCHIVE_FILTER_ARCHIVED}>Archived nutrients</MenuItem>
                <MenuItem value={ARCHIVE_FILTER_ALL}>All nutrients</MenuItem>
              </Select>
            </FormControl>
          </Stack>

          {items.length === 0 ? (
            <Alert severity="info" role="status">
              No nutrients are registered yet.
            </Alert>
          ) : visibleNutrients.length === 0 ? (
            <Alert severity="info" role="status">
              No nutrients match the current search, category, or status filter.
            </Alert>
          ) : (
            <Stack spacing={1}>
              <Typography variant="body2" color="text.secondary" component="p">
                {visibleNutrients.length === items.length
                  ? `${items.length} nutrients`
                  : `${visibleNutrients.length} of ${items.length} nutrients`}
              </Typography>
              <TableContainer component={Paper} variant="outlined" sx={{ overflowX: "auto" }}>
                <Table aria-label="Nutrient library" size="small" sx={{ minWidth: 640 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Name</TableCell>
                      <TableCell>Symbol</TableCell>
                      <TableCell>Category</TableCell>
                      <TableCell align="right">Atomic Mass (g/mol)</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {visibleNutrients.map((nutrient) => (
                      <TableRow
                        key={nutrient.id}
                        hover
                        sx={
                          nutrient.isArchived
                            ? {
                                bgcolor: "action.hover",
                                "& td": { color: "text.secondary" },
                              }
                            : undefined
                        }
                      >
                        <TableCell>{nutrient.name}</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>{nutrient.symbol}</TableCell>
                        <TableCell>{formatNutrientCategory(nutrient.category)}</TableCell>
                        <TableCell align="right">{formatAtomicMass(nutrient.atomicMass)}</TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={formatNutrientStatus(nutrient.isArchived)}
                            color={nutrient.isArchived ? "default" : "success"}
                            variant={nutrient.isArchived ? "filled" : "outlined"}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Stack direction="row" spacing={0} justifyContent="flex-end">
                            <Tooltip title="Edit nutrient">
                              <IconButton
                                component={RouterLink}
                                to={`/nutrients/${nutrient.id}/edit`}
                                aria-label={`Edit ${nutrient.name}`}
                                size="small"
                              >
                                <EditOutlinedIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            {nutrient.isArchived ? (
                              <Tooltip title="Restore nutrient">
                                <span>
                                  <IconButton
                                    aria-label={`Restore ${nutrient.name}`}
                                    size="small"
                                    onClick={() =>
                                      setPendingAction({ type: "unarchive", nutrient })
                                    }
                                  >
                                    <UnarchiveOutlinedIcon fontSize="small" />
                                  </IconButton>
                                </span>
                              </Tooltip>
                            ) : (
                              <Tooltip title="Archive nutrient">
                                <span>
                                  <IconButton
                                    aria-label={`Archive ${nutrient.name}`}
                                    size="small"
                                    onClick={() =>
                                      setPendingAction({ type: "archive", nutrient })
                                    }
                                  >
                                    <ArchiveOutlinedIcon fontSize="small" />
                                  </IconButton>
                                </span>
                              </Tooltip>
                            )}
                            <Tooltip title="Delete nutrient">
                              <span>
                                <IconButton
                                  aria-label={`Delete ${nutrient.name}`}
                                  size="small"
                                  onClick={() => setPendingAction({ type: "delete", nutrient })}
                                >
                                  <DeleteOutlineIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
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
          confirmColor={pendingDialog.confirmColor}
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
