import "dotenv/config";

export const config = {
  port: Number(process.env.API_PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? "development-only-secret-change-me",
  cookieSecure: process.env.COOKIE_SECURE === "true",
  isProduction: process.env.NODE_ENV === "production",
};

if (config.isProduction && config.jwtSecret.includes("development-only")) {
  throw new Error("JWT_SECRET must be set in production.");
}
