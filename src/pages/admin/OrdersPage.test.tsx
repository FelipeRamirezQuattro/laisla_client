import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formatCOP } from '../../utils/formatCurrency';
import { loadSplit } from '../../utils/splitStorage';
import { OrdersPage } from './OrdersPage';

const { create, update, preview, getOne, confirm, success, tables } = vi.hoisted(() => ({
  success: vi.fn(), create: vi.fn(), update: vi.fn(), preview: vi.fn(), getOne: vi.fn(), confirm: vi.fn(),
  tables: [] as Array<Record<string, unknown>>,
}));

vi.mock('../../api/orders', () => ({
  ordersApi: { getAll: () => Promise.resolve({ data: { orders: [] } }), create, getOne, update, preview },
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
vi.mock('../../hooks/useToast', () => ({ useToast: () => ({ success, error: vi.fn() }) }));

beforeEach(() => {
  // Sin promociones: el servidor devuelve las mismas líneas.
  preview.mockImplementation(({ items }: { items: Array<{ quantity: number; unitPrice: number }> }) => {
    const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    return Promise.resolve({ data: { items, promotions: [], excludedPromotions: [], subtotal: total, total } });
  });
});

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
  const button = screen.getByRole('button', { name: 'Confirmar pedido' });
  await waitFor(() => expect(button).toBeEnabled());
  await user.click(button);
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

describe('OrdersPage: promociones al editar', () => {
  const saved = {
    _id: 'o1', tableId: 't1', status: 'in-progress', total: 22000, createdAt: '2026-12-29T15:00:00.000Z',
    excludedPromotions: [{ promotionId: 'torta', name: 'Torta del día', by: 'u1', at: '2026-12-29T15:00:00.000Z' }],
    items: [{
      productId: 'cafe', productName: 'Café Taza', variantSize: 'Taza', quantity: 2, unitPrice: 13000,
      taxRate: 0.08, taxAmount: 814.8148, discountAmount: 4000,
    }],
  };

  beforeEach(() => {
    window.scrollTo = vi.fn();
    tables.splice(0, tables.length, { _id: 't1', name: 'Mesa 1', capacity: 2, zone: 'x', status: 'occupied', currentOrderId: 'o1' });
    getOne.mockResolvedValue({ data: saved });
    update.mockResolvedValue({ data: saved });
    preview.mockRejectedValue(new Error('red'));
  });

  it('sin vista previa usa precios normales y conserva las promociones quitadas', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><OrdersPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Editar pedido de Mesa 1' }));
    await screen.findByText('No se pudieron calcular las promociones; se aplicarán al guardar');
    expect(screen.getByText('Total').nextSibling).toHaveTextContent('26.000');
    expect(screen.getByRole('button', { name: 'Volver a aplicar Torta del día' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Actualizar pedido' }));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    const [, data] = update.mock.calls[0];
    expect(data.excludedPromotionIds).toEqual(['torta']);
    expect(data.items[0]).not.toHaveProperty('discountAmount');
    expect(data.items[0].taxAmount).toBeCloseTo(13000 - 13000 / 1.08);
  });
});

describe('OrdersPage: limpiar y promociones quitadas', () => {
  const removed = { promotionId: 'torta', name: 'Torta del día' };

  beforeEach(() => {
    window.scrollTo = vi.fn();
    create.mockReset().mockResolvedValue({ data: { _id: 'nuevo', total: 10000 } });
    update.mockReset().mockResolvedValue({ data: { _id: 'o1', total: 5000 } });
    preview.mockImplementation(({ items, excludedPromotionIds }) => Promise.resolve({
      data: {
        items, excludedPromotions: [], subtotal: 10000, total: 10000,
        promotions: excludedPromotionIds.length ? [] : [{ ...removed, amount: 1, times: 1, units: [], groups: [], benefit: { type: 'percent', value: 1 } }],
      },
    }));
  });

  it('en un pedido nuevo, Limpiar olvida las promociones quitadas', async () => {
    const user = await takeOrder();
    await user.click(await screen.findByRole('button', { name: 'Quitar promoción Torta del día' }));
    await user.click(screen.getByRole('button', { name: 'Limpiar' }));
    await user.click(screen.getByRole('button', { name: /Taza/ }));
    await confirmOrder(user);
    expect(create.mock.calls[0][0].excludedPromotionIds).toEqual([]);
  });

  it('al editar un pedido guardado, Limpiar las conserva', async () => {
    tables.splice(0, tables.length, { _id: 't1', name: 'Mesa 1', capacity: 2, zone: 'x', status: 'occupied', currentOrderId: 'o1' });
    getOne.mockResolvedValue({
      data: {
        _id: 'o1', tableId: 't1', status: 'in-progress', total: 5000, createdAt: '2026-12-29T15:00:00.000Z',
        excludedPromotions: [removed],
        items: [{ productId: 'cafe', productName: 'Café Taza', variantSize: 'Taza', quantity: 1, unitPrice: 5000 }],
      },
    });
    const user = userEvent.setup();
    render(<MemoryRouter><OrdersPage /></MemoryRouter>);
    await user.click(await screen.findByRole('button', { name: 'Editar pedido de Mesa 1' }));
    await user.click(await screen.findByRole('button', { name: 'Limpiar' }));
    await user.click(screen.getByRole('button', { name: /^Taza/ }));
    const button = screen.getByRole('button', { name: 'Actualizar pedido' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(update.mock.calls[0][1].excludedPromotionIds).toEqual(['torta']);
  });
});

describe('OrdersPage: total distinto al guardar', () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    success.mockClear();
  });

  it('avisa el total que quedó guardado', async () => {
    create.mockResolvedValue({ data: { _id: 'nuevo', total: 8000 } });
    const user = await takeOrder();
    await confirmOrder(user);
    await waitFor(() => expect(success).toHaveBeenCalledWith(`Pedido creado. El total quedó en ${formatCOP(8000)}`));
  });

  it('si coincide no agrega el aviso', async () => {
    create.mockResolvedValue({ data: { _id: 'nuevo', total: 10000 } });
    const user = await takeOrder();
    await confirmOrder(user);
    await waitFor(() => expect(success).toHaveBeenCalledWith('Pedido creado'));
  });
});
