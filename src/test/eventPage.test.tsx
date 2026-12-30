import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { publicApi } from "../api/public";
import { EventDetailPage } from "../pages/public/EventDetailPage";
import { bookingClosed } from "../utils/eventBooking";

vi.mock("../api/public", () => ({ publicApi: { getEvent: vi.fn() } }));

const event = {
  _id: "1", title: "Tarde Salsera", type: "other", description: "Hoy hay salsa\nPromos",
  date: "2026-12-30T00:00:00.000Z", time: "14:00", pricePerPerson: 0,
  maxCapacity: 20, currentRegistrations: 0,
};

async function open(now: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(now));
  vi.mocked(publicApi.getEvent).mockResolvedValue({ data: event } as never);
  render(
    <MemoryRouter initialEntries={["/reservar/eventos/1"]}>
      <Routes><Route path="/reservar/eventos/:id" element={<EventDetailPage />} /></Routes>
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { name: "Tarde Salsera" });
}

describe("página del evento", () => {
  afterEach(() => vi.useRealTimers());

  it("cierra a la hora de inicio en Colombia", () => {
    expect(bookingClosed(event, new Date("2026-12-30T13:59:00-05:00"))).toBe(false);
    expect(bookingClosed(event, new Date("2026-12-30T14:00:00-05:00"))).toBe(true);
  });

  it("antes de empezar muestra el formulario y conserva los saltos de línea", async () => {
    await open("2026-12-30T10:00:00-05:00");
    expect(screen.getByRole("button", { name: "Confirmar reserva" })).toBeTruthy();
    expect(screen.getByText(/Hoy hay salsa/).className).toContain("ev-description");
  });

  it("después de empezar ya no ofrece reservar", async () => {
    await open("2026-12-30T14:01:00-05:00");
    expect(screen.queryByRole("button", { name: "Confirmar reserva" })).toBeNull();
    expect(screen.getByText(/ya cerraron/)).toBeTruthy();
  });
});
