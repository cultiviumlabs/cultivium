import type { SvgIconProps } from "@mui/material/SvgIcon";
import AgricultureOutlinedIcon from "@mui/icons-material/AgricultureOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import SaveAltOutlinedIcon from "@mui/icons-material/SaveAltOutlined";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import type { ComponentType } from "react";

export type NavItem = {
  readonly label: string;
  readonly path: string;
  readonly icon: ComponentType<SvgIconProps>;
};

export const mainNavItems: readonly NavItem[] = [
  { label: "Home", path: "/", icon: HomeOutlinedIcon },
  { label: "Nutrients", path: "/nutrients", icon: ScienceOutlinedIcon },
  { label: "Fertilizers", path: "/fertilizers", icon: AgricultureOutlinedIcon },
  { label: "Programs", path: "/programs", icon: CalendarMonthOutlinedIcon },
  { label: "Backup", path: "/backup", icon: SaveAltOutlinedIcon },
];