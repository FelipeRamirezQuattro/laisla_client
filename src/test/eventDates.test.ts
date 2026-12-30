import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eventDateParts, eventDateTimeLabel } from "../pages/public/home/helpers";
import type { Event } from "../types";

const event = { date: "2026-12-30T00:00:00.000Z", time: "14:00" } as Event;

describe("fechas de eventos en la portada", () => {
  beforeAll(() => vi.stubEnv("TZ", "America/Bogota"));
  afterAll(() => vi.unstubAllEnvs());

  it("muestra el día elegido en el admin, no el anterior", () => {
    expect(eventDateParts(event).day).toBe("30");
    expect(eventDateTimeLabel(event)).toContain("30");
  });
});
