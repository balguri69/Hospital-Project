import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    exclude: ["**/node_modules/**", "**/dist/**"],
    env: {
      DATABASE_URL: "postgresql://hospital_user:change_me@localhost:5432/hospital_project?schema=public",
      JWT_SECRET: "test-only-secret",
    },
  },
});
