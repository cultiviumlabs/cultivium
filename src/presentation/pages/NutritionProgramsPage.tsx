import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { NutritionProgram } from "../../domain/nutrition-programs/nutrition-program";
import { ConfirmActionDialog } from "../components/ConfirmActionDialog";
import { useAppServices } from "../context/AppServicesContext";
import { getUserFacingErrorMessage } from "../errors/user-facing-messages";
import {
  isProgramNameDraftSubmittable,
  normalizeProgramDescriptionForApi,
} from "../nutrition-programs/program-metadata-form-model";

export function NutritionProgramsPage() {
  const navigate = useNavigate();
  const { nutritionPrograms, startup } = useAppServices();
  const [items, setItems] = useState<readonly NutritionProgram[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<NutritionProgram | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const loadPrograms = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      setItems(await nutritionPrograms.list());
    } catch (error) {
      setItems([]);
      setErrorMessage(getUserFacingErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [nutritionPrograms]);

  useEffect(() => {
    void loadPrograms();
  }, [loadPrograms]);

  const migrationAlert = (() => {
    const status = startup.legacyMigration;
    if (status.kind === "migrated" && status.warnings.length > 0) {
      return (
        <Alert severity="warning">
          Legacy nutrition data was migrated into programs. Review warnings:{" "}
          {status.warnings.map((w) => w.message).join(" ")}
        </Alert>
      );
    }
    if (status.kind === "awaiting_confirmation") {
      return (
        <Alert severity="warning">
          Legacy nutrition tables are ready to migrate ({status.programCount} programs,{" "}
          {status.dosageCount} dosages). Review warnings and confirm from the dialog shown at startup.
        </Alert>
      );
    }
    if (status.kind === "blocked") {
      return (
        <Alert severity="error">
          Legacy nutrition tables could not be migrated. Resolve these issues in your data:{" "}
          {status.issues.map((issue) => issue.message).join(" ")}
        </Alert>
      );
    }
    return null;
  })();

  async function handleConfirmDelete() {
    if (pendingDelete === null) {
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await nutritionPrograms.delete(pendingDelete.id);
      setPendingDelete(null);
      await loadPrograms();
    } catch (error) {
      setDeleteError(getUserFacingErrorMessage(error));
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    setIsSaving(true);
    setFormError(null);
    try {
      const program = await nutritionPrograms.create({
        name,
        description: normalizeProgramDescriptionForApi(description),
      });
      setCreateOpen(false);
      setName("");
      setDescription("");
      navigate(`/programs/${program.id}`);
    } catch (error) {
      setFormError(getUserFacingErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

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
            Nutrition programs
          </Typography>
          <Typography variant="body1" color="text.secondary" maxWidth={720}>
            Plan fertilization by program, week, and dosage. Each week has one recipe where you add
            fertilizer applications.
          </Typography>
        </Box>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
          <Button component={RouterLink} to="/programs/wizard" variant="outlined">
            Formulation wizard
          </Button>
          <Button variant="contained" onClick={() => setCreateOpen(true)}>
            New program
          </Button>
        </Stack>
      </Stack>

      {migrationAlert}

      {errorMessage !== null && <Alert severity="error">{errorMessage}</Alert>}
      {deleteError !== null && <Alert severity="error">{deleteError}</Alert>}

      {isLoading ? (
        <Box display="flex" justifyContent="center" py={6}>
          <CircularProgress aria-label="Loading nutrition programs" />
        </Box>
      ) : items.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }}>
          <CalendarMonthOutlinedIcon color="primary" sx={{ fontSize: 40, mb: 1 }} aria-hidden />
          <Typography variant="h3" component="h2" gutterBottom>
            No programs yet
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Create a program to start adding weeks and dosages.
          </Typography>
          <Button variant="contained" onClick={() => setCreateOpen(true)}>
            Create your first program
          </Button>
        </Paper>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Name</TableCell>
                <TableCell scope="col">Description</TableCell>
                <TableCell scope="col" align="right">
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((program) => (
                <TableRow key={program.id} hover>
                  <TableCell>
                    <Button
                      component={RouterLink}
                      to={`/programs/${program.id}`}
                      sx={{ textTransform: "none", fontWeight: 600, p: 0 }}
                    >
                      {program.name}
                    </Button>
                  </TableCell>
                  <TableCell>{program.description ?? "—"}</TableCell>
                  <TableCell align="right">
                    <Tooltip title="Delete program">
                      <span>
                        <IconButton
                          aria-label={`Delete ${program.name}`}
                          size="small"
                          color="error"
                          onClick={() => {
                            setDeleteError(null);
                            setPendingDelete(program);
                          }}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {pendingDelete !== null ? (
        <ConfirmActionDialog
          open
          title="Delete program"
          description={`Permanently delete "${pendingDelete.name}"? All weeks, recipes, and dosages in this program will be removed. This cannot be undone.`}
          confirmLabel="Delete"
          confirmColor="error"
          isConfirming={isDeleting}
          onCancel={() => {
            if (!isDeleting) {
              setPendingDelete(null);
            }
          }}
          onConfirm={() => {
            void handleConfirmDelete();
          }}
        />
      ) : null}

      <Dialog open={createOpen} onClose={() => !isSaving && setCreateOpen(false)} fullWidth maxWidth="sm">
        <form onSubmit={handleCreate}>
          <DialogTitle>New nutrition program</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {formError !== null && <Alert severity="error">{formError}</Alert>}
              <TextField
                label="Program name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                autoFocus
                fullWidth
              />
              <TextField
                label="Description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                fullWidth
                multiline
                minRows={2}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCreateOpen(false)} disabled={isSaving}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={isSaving || !isProgramNameDraftSubmittable(name)}
            >
              Create
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Stack>
  );
}