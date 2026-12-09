/** @vitest-environment jsdom */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";

function HashRouteSmokeApp() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/nutrients" element={<div>Nutrients route loaded</div>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}

describe("GitHub Pages hash routing smoke checks", () => {
  it("resolves in-app routes from hash URLs after navigation refresh", () => {
    window.location.hash = "#/nutrients";
    render(<HashRouteSmokeApp />);
    expect(screen.getByText("Nutrients route loaded")).toBeTruthy();
  });
});