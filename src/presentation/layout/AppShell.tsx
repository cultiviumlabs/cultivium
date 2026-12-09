import MenuIcon from "@mui/icons-material/Menu";
import {
  AppBar,
  Box,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { BrandLogo } from "../brand/BrandLogo";
import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useAppServices } from "../context/AppServicesContext";
import { LegacyMigrationConfirmDialog } from "./LegacyMigrationConfirmDialog";
import { LegacyMigrationAlert } from "./LegacyMigrationAlert";
import { mainNavItems } from "./nav-config";

const drawerWidth = 260;

export type AppShellProps = {
  readonly children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
  const [mobileOpen, setMobileOpen] = useState(false);
  const { startup, legacyMigration } = useAppServices();
  const [migrationDialogDismissed, setMigrationDialogDismissed] = useState(false);

  const drawer = (
    <Box component="nav" aria-label="Main navigation">
      <Toolbar sx={{ px: 2, minHeight: { xs: 56, sm: 64 } }}>
        <BrandLogo variant="full" height={40} linkToHome />
      </Toolbar>
      <Divider />
      <List sx={{ pt: 1 }}>
        {mainNavItems.map((item) => (
          <ListItem key={item.path} disablePadding>
            <NavLink
              to={item.path}
              end={item.path === "/"}
              onClick={() => {
                if (!isDesktop) {
                  setMobileOpen(false);
                }
              }}
              style={{ textDecoration: "none", color: "inherit", display: "block" }}
            >
              {({ isActive }) => (
                <ListItemButton selected={isActive} aria-current={isActive ? "page" : undefined}>
                  <ListItemIcon aria-hidden>
                    <item.icon color="primary" />
                  </ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    primaryTypographyProps={{ fontWeight: isActive ? 600 : 400 }}
                  />
                </ListItemButton>
              )}
            </NavLink>
          </ListItem>
        ))}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100dvh", bgcolor: "background.default" }}>
      <AppBar
        position="fixed"
        sx={{
          width: { md: `calc(100% - ${drawerWidth}px)` },
          ml: { md: `${drawerWidth}px` },
        }}
      >
        <Toolbar>
          {!isDesktop && (
            <IconButton
              color="inherit"
              edge="start"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              sx={{ mr: 1 }}
            >
              <MenuIcon />
            </IconButton>
          )}
          <Box sx={{ flexGrow: 1, display: { xs: "flex", md: "none" }, alignItems: "center" }}>
            <BrandLogo variant="full" height={32} linkToHome />
          </Box>
        </Toolbar>
      </AppBar>

      <Box component="aside" aria-label="Sidebar" sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}>
        {isDesktop ? (
          <Drawer
            variant="permanent"
            open
            sx={{
              display: { xs: "none", md: "block" },
              "& .MuiDrawer-paper": {
                width: drawerWidth,
                boxSizing: "border-box",
              },
            }}
          >
            {drawer}
          </Drawer>
        ) : (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={() => setMobileOpen(false)}
            ModalProps={{ keepMounted: true }}
            sx={{
              display: { xs: "block", md: "none" },
              "& .MuiDrawer-paper": {
                width: drawerWidth,
                boxSizing: "border-box",
              },
            }}
          >
            {drawer}
          </Drawer>
        )}
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { md: `calc(100% - ${drawerWidth}px)` },
          px: { xs: 2, sm: 3 },
          py: 3,
          mt: 8,
        }}
      >
        <LegacyMigrationAlert
          startup={startup}
          onReviewMigration={
            startup.legacyMigration.kind === "awaiting_confirmation"
              ? () => setMigrationDialogDismissed(false)
              : undefined
          }
        />
        {startup.legacyMigration.kind === "awaiting_confirmation" && !migrationDialogDismissed ? (
          <LegacyMigrationConfirmDialog
            status={startup.legacyMigration}
            legacyMigration={legacyMigration}
            onDismiss={() => setMigrationDialogDismissed(true)}
            onConfirmed={() => {
              window.location.reload();
            }}
          />
        ) : null}
        {children}
      </Box>
    </Box>
  );
}