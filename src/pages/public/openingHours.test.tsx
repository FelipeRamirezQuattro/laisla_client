import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TableReservationPage } from './TableReservationPage';
import { HomeHero } from './home/HomeHero';
import { HomeFooter } from './home/HomeFooter';
import { HomeLocation } from './home/HomeLocation';
import { bookingHours, nextOpenDayChips } from './home/helpers';

// Horario del negocio: lunes a sábado, de 2 a 9 pm.
const renderAt = (query = '') =>
  render(
    <MemoryRouter initialEntries={[`/reservar/mesa${query}`]}>
      <TableReservationPage />
    </MemoryRouter>,
  );

describe('horario de atención', () => {
  it('ninguna sección de la portada anuncia la 1 pm', () => {
    const { container } = render(
      <MemoryRouter>
        <HomeHero />
        <HomeLocation />
        <HomeFooter />
      </MemoryRouter>,
    );
    expect(container.textContent).not.toMatch(/\b1(:00)? ?(pm|a 9)/);
    expect(container.textContent).toContain('2:00 pm – 9:00 pm');
  });

  it('no ofrece reservas antes de las 2 pm', () => {
    renderAt();
    expect(screen.queryByRole('button', { name: '13:00' })).toBeNull();
    expect(screen.getByRole('button', { name: '14:00' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '20:00' })).toBeTruthy();
    expect(bookingHours.every((h) => h >= '14:00' && h <= '20:00')).toBe(true);
  });

  it('no deja reservar en domingo', () => {
    // 2030-06-16 es domingo
    renderAt('?date=2030-06-16&timeSlot=14:00&partySize=2');
    fireEvent.click(screen.getByRole('button', { name: /siguiente|continuar/i }));
    expect(screen.getByText(/lunes a sábado/i)).toBeTruthy();
  });

  it('no sugiere domingos en la portada', () => {
    expect(nextOpenDayChips(14).every((d) => new Date(`${d.value}T12:00:00`).getDay() !== 0)).toBe(true);
  });
});
