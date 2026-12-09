/** @vitest-environment jsdom */
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import { NNLS_ALGORITHM } from "../../../domain/nutrition-formulation";
import { appTheme } from "../../theme/app-theme";
import { FormulationAlgorithmCombobox } from "./FormulationAlgorithmCombobox";

describe("FormulationAlgorithmCombobox", () => {
  it("exposes NNLS in the listbox when opened", async () => {
    render(
      <ThemeProvider theme={appTheme}>
        <FormulationAlgorithmCombobox
          algorithms={[NNLS_ALGORITHM]}
          value={NNLS_ALGORITHM.id}
          onChange={() => undefined}
        />
      </ThemeProvider>,
    );

    const combobox = screen.getByRole("combobox", { name: "Formulation algorithm" });
    fireEvent.mouseDown(combobox);
    expect(
      within(screen.getByRole("listbox")).getByText("Non-negative least squares (NNLS)"),
    ).toBeTruthy();
  });
});