import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(import.meta.dirname, "../../..");

describe("GitHub Pages build smoke checks", () => {
  it("configures the Vite base path for the repository subpath", () => {
    const viteConfigSource = readFileSync(resolve(projectRoot, "vite.config.ts"), "utf8");
    expect(viteConfigSource).toContain('base: "/cultivium/"');
  });

  it("emits built asset URLs under the configured base when dist exists", () => {
    if (process.env.GITHUB_PAGES_SMOKE !== "1") {
      return;
    }
    const indexPath = resolve(projectRoot, "dist/index.html");
    expect(existsSync(indexPath)).toBe(true);
    const html = readFileSync(indexPath, "utf8");
    expect(html).toMatch(/\/cultivium\/assets\//);
  });
});