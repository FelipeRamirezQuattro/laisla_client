import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSplit } from '../../utils/splitStorage';
import { OrdersPage } from './OrdersPage';

const { create, getOne, confirm, tables } = vi.hoisted(() => ({
  create: vi.fn(), getOne: vi.fn(), confirm: vi.fn(), tables: [] as Array<Record<string, unknown>>,
}));

vi.mock('../../api/orders', () => ({
  ordersApi: { getAll: () => Promise.resolve({ data: { orders: [] } }), create, getOne, update: vi.fn() },
}));
vi.mock('../../api/tables', () => ({
  tablesApi: {
    getAll: () => Promise.resolve({ data: tables }),
    getZones: () => Promise.resolve({ data: [] }),
  },
}));
vi.mock('../../api/costs', () => ({
  recipesApi: {
    getAll: () => Promise.resolve({
      data: [{ _id: 'cafe', name: 'Café', category: 'bebidas', variants: [{ size: 'Taza', salePrice: 5000 }] }],
    }),
    getCategories: () => Promise.resolve({ data: [{ value: 'bebidas', label: 'Bebidas' }] }),
  },
}));
vi.mock('../../hooks/useConfirm', () => ({ useConfirm: () => confirm }));
vi.mock('../../hooks/useToast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));

async function takeOrder() {
  const user = userEvent.setup();
  render(<MemoryRouter><OrdersPage /></MemoryRouter>);
  await user.click(await screen.findByRole('button', { name: /Sin mesa \/ Mostrador/ }));
  const variant = screen.getByRole('button', { name: /Taza/ });
  await user.click(variant);
  await user.click(variant);
  return user;
}

async function splitByPerson(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Dividir cuenta' }));
  await user.click(screen.getByRole('button', { name: 'Por persona' }));
  await user.click(screen.getByRole('button', { name: 'Agregar persona' }));
  const unit = screen.getByRole('group', { name: 'Café Taza (1 de 2)' });
  await user.click(within(unit).getByRole('button', { name: 'Persona 1' }));
  await user.click(screen.getByRole('button', { name: 'Listo' }));
}

async function confirmOrder(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Confirmar pedido' }));
  await user.click(screen.getByRole('button', { name: 'Crear pedido' }));
  await waitFor(() => expect(create).toHaveBeenCalled());
}

describe('OrdersPage: dividir cuenta', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    create.mockResolvedValue({ data: { _id: 'nuevo' } });
  });

  it('guarda la división del pedido nuevo sin enviarla al servidor', async () => {
    const user = await takeOrder();
    await splitByPerson(user);
    await confirmOrder(user);
    await waitFor(() => expect(loadSplit('nuevo')?.units).toEqual({ 'cafe:Taza': [['p1'], []] }));
    expect(JSON.stringify(create.mock.calls[0][0])).not.toMatch(/split|people|"units"|p1/);
  });

  it('sin dividir no guarda nada', async () => {
    const user = await takeOrder();
    await confirmOrder(user);
    expect(loadSplit('nuevo')).toBeNull();
  });

  it('vaciar el pedido descarta la división anterior', async () => {
    const user = await takeOrder();
    await splitByPerson(user);
    await user.click(screen.getByRole('button', { name: 'Limpiar' }));
    await user.click(screen.getByRole('button', { name: /Taza/ }));
    await confirmOrder(user);
    expect(loadSplit('nuevo')).toBeNull();
  });
});

describe('OrdersPage: editar desde una mesa ocupada', () => {
  const busy = (n: number) => ({ _id: `t${n}`, name: `Mesa ${n}`, capacity: 2, zone: 'x', status: 'occupied', currentOrderId: `o${n}` });
  const orderOf = (n: number) => ({
    _id: `o${n}`, tableId: `t${n}`, status: 'in-progress', total: 5000, createdAt: '2026-12-29T15:00:00.000Z',
    items: [{ productId: 'cafe', productName: 'Café Taza', variantSize: 'Taza', quantity: 1, unitPrice: 5000 }],
  });

  beforeEach(() => {
    window.scrollTo = vi.fn();
    tables.splice(0, tables.length, busy(1), busy(2));
    getOne.mockImplementation((id: string) => Promise.resolve({ data: orderOf(Number(id.slice(1))) }));
    confirm.mockResolvedValue(false);
  });

  async function editTable1() {
    const user = userEvent.setup();
    render(<MemoryRouter><OrdersPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Editar pedido de Mesa 1' }));
    await screen.findByRole('button', { name: 'Actualizar pedido' });
    return user;
  }

  it('pide confirmación si el pedido en edición tiene cambios sin guardar', async () => {
    const user = await editTable1();
    await user.click(screen.getByRole('button', { name: /^Taza/ }));
    await user.click(screen.getByRole('button', { name: 'Cambiar' }));
    await user.click(screen.getByRole('button', { name: 'Editar pedido de Mesa 2' }));
    expect(confirm).toHaveBeenCalled();
    expect(getOne).not.toHaveBeenCalledWith('o2');
  });

  it('sin cambios, pasa a otro pedido sin preguntar', async () => {
    const user = await editTable1();
    await user.click(screen.getByRole('button', { name: 'Cambiar' }));
    await user.click(screen.getByRole('button', { name: 'Editar pedido de Mesa 2' }));
    await waitFor(() => expect(getOne).toHaveBeenCalledWith('o2'));
    expect(confirm).not.toHaveBeenCalled();
  });
});
