import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '../../store/authStore';
import { DashboardShortcuts } from './DashboardShortcuts';

const pendingDaily = vi.hoisted(() => vi.fn());
vi.mock('../../api/promotions', () => ({ promotionsApi: { pendingDaily } }));

const NOTICE = /Falta confirmar la torta del día/;
const renderShortcuts = () => render(<MemoryRouter><DashboardShortcuts /></MemoryRouter>);

describe('DashboardShortcuts', () => {
  beforeEach(() => {
    pendingDaily.mockReset().mockResolvedValue({ data: [] });
    useAuthStore.setState({ isAdmin: true });
  });

  it('gives an admin shortcuts to recipes and supplies', () => {
    renderShortcuts();
    expect(screen.getByRole('link', { name: 'Recetas' })).toHaveAttribute('href', '/admin/costos/recetas');
    expect(screen.getByRole('link', { name: 'Insumos' })).toHaveAttribute('href', '/admin/costos/inventario/catalogo');
  });

  it('warns when the cake of the day is still unconfirmed', async () => {
    pendingDaily.mockResolvedValue({ data: [{ _id: 'd1', name: 'Torta del día' }] });
    renderShortcuts();
    expect(await screen.findByRole('link', { name: NOTICE })).toHaveAttribute('href', '/admin/promociones');
  });

  it('shows no warning when nothing is pending', async () => {
    renderShortcuts();
    await waitFor(() => expect(pendingDaily).toHaveBeenCalled());
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
  });

  it('keeps the shortcuts when the pending check fails', async () => {
    pendingDaily.mockRejectedValue(new Error('offline'));
    renderShortcuts();
    await waitFor(() => expect(pendingDaily).toHaveBeenCalled());
    expect(screen.getByRole('link', { name: 'Recetas' })).toBeInTheDocument();
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
  });

  it('renders nothing and skips the API for a non-admin', () => {
    useAuthStore.setState({ isAdmin: false });
    const { container } = renderShortcuts();
    expect(container).toBeEmptyDOMElement();
    expect(pendingDaily).not.toHaveBeenCalled();
  });
});
