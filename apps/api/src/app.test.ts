import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";

describe("hospital API foundation", () => {
  it("reports health", async () => {
    const response = await request(createApp()).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
  });

  it("protects the current-user route", async () => {
    const response = await request(createApp()).get("/api/auth/me");
    expect(response.status).toBe(401);
  });
});
