import { Box, type SxProps, type Theme } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

const brandAssets = {
  full: "brand/logo-nav.png",
  hero: "brand/logo-hero.png",
  icon: "brand/icon-32.png",
} as const;

export type BrandLogoVariant = keyof typeof brandAssets;

export type BrandLogoProps = {
  readonly variant?: BrandLogoVariant;
  /** Display height in CSS pixels; width follows the asset aspect ratio. */
  readonly height?: number;
  readonly linkToHome?: boolean;
  readonly sx?: SxProps<Theme>;
};

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL;
  return `${base}${path.replace(/^\//, "")}`;
}

const defaultHeights: Record<BrandLogoVariant, number> = {
  full: 36,
  hero: 72,
  icon: 32,
};

const altText = "Cultivium Labs";

export function BrandLogo({
  variant = "full",
  height,
  linkToHome = false,
  sx,
}: BrandLogoProps) {
  const resolvedHeight = height ?? defaultHeights[variant];
  const image = (
    <Box
      component="img"
      src={assetUrl(brandAssets[variant])}
      alt={altText}
      sx={{
        display: "block",
        height: resolvedHeight,
        width: "auto",
        maxWidth: "100%",
        ...sx,
      }}
    />
  );

  if (!linkToHome) {
    return image;
  }

  return (
    <RouterLink
      to="/"
      aria-label={`${altText} home`}
      style={{ display: "inline-flex", alignItems: "center", lineHeight: 0 }}
    >
      {image}
    </RouterLink>
  );
}