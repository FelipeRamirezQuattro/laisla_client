import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSplit } from '../../utils/splitStorage';
import { BillingPage } from './BillingPage';

const { getAll, close, cancel } = vi.hoisted(() => ({ getAll: vi.fn(), close: vi.fn(), cancel: vi.fn() }));

vi.mock('../../api/orders', () => ({ ordersApi: { getAll, close, cancel } }));
vi.mock('../../api/tables', () => ({ tablesApi: { getAll: () => Promise.resolve({ data: [] }) } }));
vi.mock('../../api/fiscal', () => ({ fiscalApi: { getOrderTicket: vi.fn() } }));
vi.mock('../../api/printing', () => ({
  printConfigApi: { get: () => Promise.resolve({ data: null }) },
  printingAlertsApi: { get: () => Promise.resolve({ data: { noCajaPrinter: true } }) },
  printJobsApi: { getAll: () => Promise.resolve({ data: { jobs: [] } }) },
}));
vi.mock('../../hooks/useToast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock('../../store/shiftStore', () => ({ useShiftStore: () => ({ openShift: { _id: 's1' } }) }));
vi.mock('../../components/fiscal/FiscalCustomerSelect', () => ({ FiscalCustomerSelect: () => null }));

const order = {
  _id: 'o1',
  status: 'delivered',
  total: 12000,
  createdAt: '2026-12-29T15:00:00.000Z',
  items: [
    { productId: 'cafe', productName: 'Café', quantity: 1, unitPrice: 5000 },
    { productId: 'jugo', productName: 'Jugo', quantity: 1, unitPrice: 7000 },
  ],
};

async function openBilling() {
  const user = userEvent.setup();
  render(<MemoryRouter><BillingPage /></MemoryRouter>);
  await user.click((await screen.findAllByRole('button', { name: 'Facturar' }))[0]);
  return user;
}
const confirmButton = () => screen.getByRole('button', { name: 'Confirmar factura' });

describe('BillingPage: dividir cuenta', () => {
  beforeEach(() => {
    getAll.mockResolvedValue({ data: { orders: [order] } });
    close.mockResolvedValue({ data: { ...order, status: 'billed' } });
  });

  it('sin dividir factura como hoy', async () => {
    const user = await openBilling();
    await user.click(confirmButton());
    expect(close).toHaveBeenCalledWith('o1', [{ method: 'cash', amount: 12000 }], undefined, undefined);
  });

  it('partes iguales envía los pagos sumados por método y borra la división', async () => {
    const user = await openBilling();
    await user.click(screen.getByRole('button', { name: 'Dividir cuenta' }));
    await user.selectOptions(screen.getAllByLabelText('Método de pago')[1], 'nequi');
    await user.click(confirmButton());
    expect(close).toHaveBeenCalledWith(
      'o1', [{ method: 'cash', amount: 6000 }, { method: 'nequi', amount: 6000 }], undefined, undefined
    );
    await waitFor(() => expect(loadSplit('o1')).toBeNull());
  });

  it('por persona no deja confirmar con algo sin asignar', async () => {
    const user = await openBilling();
    await user.click(screen.getByRole('button', { name: 'Dividir cuenta' }));
    await user.click(screen.getByRole('button', { name: 'Por persona' }));
    expect(confirmButton()).toBeDisabled();
  });

  it('cerrar el modal conserva la división y se puede cobrar sin dividir', async () => {
    const user = await openBilling();
    await user.click(screen.getByRole('button', { name: 'Dividir cuenta' }));
    await user.click(screen.getByRole('button', { name: 'Por persona' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getAllByRole('button', { name: 'Facturar' })[0]);
    expect(screen.getByRole('button', { name: 'Por persona' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Cobrar sin dividir' }));
    expect(loadSplit('o1')).toBeNull();
    expect(confirmButton()).toBeEnabled();
  });

  it('si facturar falla, la división no se pierde', async () => {
    close.mockRejectedValue(new Error('red'));
    const user = await openBilling();
    await user.click(screen.getByRole('button', { name: 'Dividir cuenta' }));
    await user.click(confirmButton());
    expect(loadSplit('o1')).not.toBeNull();
  });

  it('si el pedido cambia, "Pagó" no queda marcado sobre otro monto', async () => {
    const user = await openBilling();
    await user.click(screen.getByRole('button', { name: 'Dividir cuenta' }));
    await user.click(screen.getAllByLabelText('Pagó')[0]);
    expect(screen.getAllByLabelText('Pagó')[0]).toBeChecked();
    cleanup();

    const extra = { productId: 'torta', productName: 'Torta', quantity: 1, unitPrice: 5000 };
    getAll.mockResolvedValue({ data: { orders: [{ ...order, total: 17000, items: [...order.items, extra] }] } });
    await openBilling();
    expect(screen.getAllByLabelText('Pagó')[0]).not.toBeChecked();
  });
});
