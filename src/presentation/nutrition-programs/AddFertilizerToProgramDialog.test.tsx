/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestFertilizer } from "../../domain/fertilizers/fertilizer-test-fixtures";
import { appTheme } from "../theme/app-theme";
import { AddFertilizerToProgramDialog } from "./AddFertilizerToProgramDialog";

const domain = {
  createId: (() => {
    let n = 1;
    return () => `00000000-0000-4000-8000-${String(n++).padStart(12, "0")}`;
  })(),
  now: () => new Date("2026-12-07T18:00:00.000Z"),
};

afterEach(() => {
  cleanup();
});

function renderDialog(
  overrides: Partial<Parameters<typeof AddFertilizerToProgramDialog>[0]> & { open?: boolean } = {},
) {
  const onClose = vi.fn();
  const onConfirm = vi.fn();
  const calcium = createTestFertilizer({ name: "Calcium nitrate" }, domain);
  const potassium = createTestFertilizer({ name: "Potassium sulfate" }, domain);

  render(
    <ThemeProvider theme={appTheme}>
      <AddFertilizerToProgramDialog
        open
        options={[calcium, potassium]}
        optionsLoading={false}
        optionsError={null}
        onClose={onClose}
        onConfirm={onConfirm}
        {...overrides}
      />
    </ThemeProvider>,
  );

  return { onClose, onConfirm, calcium, potassium };
}

function openFertilizerListbox(): HTMLElement {
  const combobox = screen.getByRole("combobox", { name: "Fertilizer" });
  fireEvent.mouseDown(combobox);
  fireEvent.click(combobox);
  return screen.getByRole("listbox");
}

describe("AddFertilizerToProgramDialog", () => {
  it("disables Add without a selection", () => {
    renderDialog();
    expect(screen.getByRole("button", { name: "Add" }).hasAttribute("disabled")).toBe(true);
  });

  it("lists every addable fertilizer when opened", () => {
    renderDialog();
    const listbox = openFertilizerListbox();
    expect(within(listbox).getAllByRole("option")).toHaveLength(2);
  });

  it("confirms a selected fertilizer", () => {
    const { onConfirm, potassium } = renderDialog();
    const listbox = openFertilizerListbox();
    fireEvent.click(within(listbox).getByText("Potassium sulfate"));
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onConfirm).toHaveBeenCalledWith(potassium.id);
  });

  it("shows empty state when there are no addable fertilizers", () => {
    renderDialog({ options: [] });
    const combobox = screen.getByRole("combobox", { name: "Fertilizer" });
    fireEvent.mouseDown(combobox);
    expect(screen.getByText("No fertilizers match your search.")).toBeTruthy();
  });

  it("shows loading state on the combobox", () => {
    renderDialog({ optionsLoading: true, options: [] });
    const combobox = screen.getByRole("combobox", { name: "Fertilizer" });
    fireEvent.mouseDown(combobox);
    expect(screen.getByText("Loading fertilizers...")).toBeTruthy();
  });

  it("shows error state and blocks selection", () => {
    renderDialog({ optionsError: "Could not load fertilizers.", options: [] });
    expect(screen.getByText("Could not load fertilizers.")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Fertilizer" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Add" }).hasAttribute("disabled")).toBe(true);
  });

  it("excludes options not passed in (archived and in-program filtered upstream)", () => {
    const inProgramOnly = createTestFertilizer({ name: "In program only" }, domain);
    renderDialog({ options: [inProgramOnly] });
    const listbox = openFertilizerListbox();
    expect(within(listbox).getAllByRole("option")).toHaveLength(1);
    expect(within(listbox).getByText("In program only")).toBeTruthy();
  });

  it("supports keyboard navigation to select an option", () => {
    const { onConfirm, calcium } = renderDialog();
    const combobox = screen.getByRole("combobox", { name: "Fertilizer" });
    fireEvent.mouseDown(combobox);
    fireEvent.keyDown(combobox, { key: "ArrowDown" });
    fireEvent.keyDown(combobox, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onConfirm).toHaveBeenCalledWith(calcium.id);
  });
});