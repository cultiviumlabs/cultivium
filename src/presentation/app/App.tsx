import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { appTheme } from "../theme/app-theme";
import { AppBootstrap } from "./AppBootstrap";

export function App() {
  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <AppBootstrap />
    </ThemeProvider>
  );
}