/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { type ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appTheme } from "../theme/app-theme";
import { EditProgramMetadataDialog } from "./EditProgramMetadataDialog";

afterEach(() => {
  cleanup();
});

function renderDialog(
  props: Partial<ComponentProps<typeof EditProgramMetadataDialog>> = {},
) {
  const onSave = vi.fn(async () => {});
  const onClose = vi.fn();
  render(
    <ThemeProvider theme={appTheme}>
      <EditProgramMetadataDialog
        open
        initialName="Spring plan"
        initialDescription="Notes"
        isSaving={false}
        saveError={null}
        onClose={onClose}
        onSave={onSave}
        {...props}
      />
    </ThemeProvider>,
  );
  return { onSave, onClose };
}

describe("EditProgramMetadataDialog", () => {
  it("prepopulates name and description", () => {
    renderDialog();
    expect(screen.getByDisplayValue("Spring plan")).toBeTruthy();
    expect(screen.getByDisplayValue("Notes")).toBeTruthy();
  });

  it("disables save when name is only whitespace", () => {
    renderDialog();
    fireEvent.change(screen.getByDisplayValue("Spring plan"), { target: { value: "   " } });
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("calls onSave with normalized description", async () => {
    const { onSave } = renderDialog();
    fireEvent.change(screen.getByDisplayValue("Spring plan"), { target: { value: "Lettuce" } });
    fireEvent.change(screen.getByDisplayValue("Notes"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ name: "Lettuce", description: null });
    });
  });

  it("cancel closes via onClose", () => {
    const { onClose } = renderDialog();
    fireEvent.change(screen.getByDisplayValue("Spring plan"), { target: { value: "Draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("shows save error and keeps draft values", () => {
    renderDialog({ saveError: "Could not save program." });
    expect(screen.getByText("Could not save program.")).toBeTruthy();
    expect(screen.getByDisplayValue("Spring plan")).toBeTruthy();
  });

  it("disables actions while saving", () => {
    renderDialog({ isSaving: true });
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(true);
  });
});