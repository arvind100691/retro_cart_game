import { defineConfig } from "vite";

const repository = process.env.GITHUB_REPOSITORY;
const [owner, repositoryName] = repository?.split("/") ?? [];
const isUserOrOrganizationSite =
  owner !== undefined &&
  repositoryName?.toLowerCase() === `${owner.toLowerCase()}.github.io`;
const base =
  process.env.GITHUB_ACTIONS === "true" &&
  repositoryName &&
  !isUserOrOrganizationSite
    ? `/${repositoryName}/`
    : "/";

export default defineConfig({
  base,
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "three-vendor": ["three"],
        },
      },
    },
  },
});
