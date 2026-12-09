import { createTheme } from "@mui/material/styles";

export const appTheme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#2E7D32",
      dark: "#1B5E20",
      light: "#4CAF50",
      contrastText: "#FFFFFF",
    },
    secondary: {
      main: "#558B2F",
      dark: "#33691E",
      light: "#8BC34A",
      contrastText: "#FFFFFF",
    },
    background: {
      default: "#F4F6F4",
      paper: "#FFFFFF",
    },
    error: {
      main: "#C62828",
    },
    text: {
      primary: "#1B1F1B",
      secondary: "#4E5D4E",
    },
    divider: "#DDE5DD",
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontSize: "1.75rem", fontWeight: 600, lineHeight: 1.25 },
    h2: { fontSize: "1.375rem", fontWeight: 600, lineHeight: 1.3 },
    h3: { fontSize: "1.125rem", fontWeight: 600, lineHeight: 1.35 },
    body1: { fontSize: "1rem", lineHeight: 1.5 },
    body2: { fontSize: "0.875rem", lineHeight: 1.45 },
    button: { textTransform: "none", fontWeight: 600 },
  },
  shape: {
    borderRadius: 8,
  },
  spacing: 8,
  components: {
    MuiAppBar: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: {
          borderBottom: "1px solid",
          borderColor: "#DDE5DD",
          backgroundColor: "#FFFFFF",
          color: "#1B1F1B",
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          borderRight: "1px solid #DDE5DD",
        },
      },
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          marginInline: 8,
          marginBlock: 2,
          "&.Mui-selected": {
            backgroundColor: "rgba(46, 125, 50, 0.12)",
            "&:hover": {
              backgroundColor: "rgba(46, 125, 50, 0.18)",
            },
          },
        },
      },
    },
  },
});