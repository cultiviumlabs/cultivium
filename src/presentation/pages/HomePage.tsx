import AgricultureOutlinedIcon from "@mui/icons-material/AgricultureOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import {
  Box,
  Card,
  CardActionArea,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { BrandLogo } from "../brand/BrandLogo";

export function HomePage() {
  return (
    <Stack spacing={3}>
      <Box>
        <BrandLogo variant="hero" height={64} sx={{ mb: 2 }} />
        <Typography variant="h1" component="h1" gutterBottom>
          Welcome
        </Typography>
        <Typography variant="body1" color="text.secondary" maxWidth={640}>
          Plan plant nutrition with fertilizers, programs, and dosages. Use the menu to open each
          module as it becomes available.
        </Typography>
      </Box>

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" },
        }}
      >
        <Card variant="outlined">
          <CardActionArea component={RouterLink} to="/nutrients">
            <CardContent>
              <Stack direction="row" spacing={1.5} alignItems="flex-start">
                <ScienceOutlinedIcon color="primary" aria-hidden />
                <Box>
                  <Typography variant="h3" component="h2" gutterBottom>
                    Nutrients
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Browse the library of chemical elements used in fertilizer composition.
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </CardActionArea>
        </Card>
        <Card variant="outlined">
          <CardActionArea component={RouterLink} to="/fertilizers">
            <CardContent>
              <Stack direction="row" spacing={1.5} alignItems="flex-start">
                <AgricultureOutlinedIcon color="primary" aria-hidden />
                <Box>
                  <Typography variant="h3" component="h2" gutterBottom>
                    Fertilizers
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Manage fertilizer products and composition used in programs.
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </CardActionArea>
        </Card>
        <Card variant="outlined">
          <CardActionArea component={RouterLink} to="/programs">
            <CardContent>
              <Stack direction="row" spacing={1.5} alignItems="flex-start">
                <CalendarMonthOutlinedIcon color="primary" aria-hidden />
                <Box>
                  <Typography variant="h3" component="h2" gutterBottom>
                    Nutrition programs
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Plan weeks, recipes, and fertilizer dosages with cost snapshots.
                  </Typography>
                </Box>
              </Stack>
            </CardContent>
          </CardActionArea>
        </Card>
      </Box>
    </Stack>
  );
}