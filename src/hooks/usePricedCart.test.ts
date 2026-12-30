import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ordersApi } from '../api/orders';
import type { OrderItem } from '../types';
import { usePricedCart } from './usePricedCart';

const cart = (quantity: number) =>
  [{ productId: 'isla', productName: 'Isla Morena', quantity, unitPrice: 13000 }] as OrderItem[];
const result = (total: number) => ({ items: [], promotions: [], excludedPromotions: [], subtotal: total, total });
type Response = Awaited<ReturnType<typeof ordersApi.preview>>;

/** Cada llamada queda pendiente hasta que la prueba la responda. */
function mockPreview() {
  const calls: Array<{ resolve: (total: number) => void; reject: () => void }> = [];
  const spy = vi.spyOn(ordersApi, 'preview').mockImplementation(
    () => new Promise<Response>((resolve, reject) => {
      calls.push({
        resolve: (total) => resolve({ data: result(total) } as Response),
        reject: () => reject(new Error('400')),
      });
    })
  );
  return { spy, calls };
}

const wait = (ms = 250) => act(() => vi.advanceTimersByTimeAsync(ms));
const setup = (initial: OrderItem[], orderId = '') =>
  renderHook(({ items }) => usePricedCart(items, orderId, []), { initialProps: { items: initial } });

describe('usePricedCart', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('no llama a la API con el carrito vacío', async () => {
    const { spy } = mockPreview();
    const { result: hook } = setup([]);
    await wait();
    expect(spy).not.toHaveBeenCalled();
    expect(hook.current).toEqual({ priced: null, pricing: false, failed: false });
  });

  it('espera 250 ms y devuelve el precio del servidor', async () => {
    const { spy, calls } = mockPreview();
    const { result: hook } = setup(cart(2), 'o1');
    await wait(249);
    expect(spy).not.toHaveBeenCalled();
    expect(hook.current.pricing).toBe(true);
    await wait(1);
    expect(spy).toHaveBeenCalledWith({ orderId: 'o1', items: cart(2), excludedPromotionIds: [] });
    await act(async () => calls[0].resolve(22000));
    expect(hook.current).toEqual({ priced: result(22000), pricing: false, failed: false });
  });

  it('no repite la petición si nada cambió', async () => {
    const { spy } = mockPreview();
    const hook = setup(cart(2));
    await wait();
    hook.rerender({ items: cart(2) });
    await wait();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('descarta la respuesta vieja que llega después', async () => {
    const { calls } = mockPreview();
    const hook = setup(cart(1));
    await wait();
    hook.rerender({ items: cart(2) });
    await wait();
    await act(async () => calls[1].resolve(22000));
    await act(async () => calls[0].resolve(13000));
    expect(hook.result.current.priced?.total).toBe(22000);
  });

  it('no muestra el precio de un carrito anterior', async () => {
    const { calls } = mockPreview();
    const hook = setup(cart(1));
    await wait();
    await act(async () => calls[0].resolve(13000));
    hook.rerender({ items: cart(2) });
    expect(hook.result.current).toEqual({ priced: null, pricing: true, failed: false });
    hook.rerender({ items: [] });
    expect(hook.result.current).toEqual({ priced: null, pricing: false, failed: false });
  });

  it.each([['vacío', []], ['distinto', cart(2)]])(
    'al volver a un carrito ya respondido, pasando por uno %s, pide el precio de nuevo',
    async (_, between) => {
      const { spy, calls } = mockPreview();
      const hook = setup(cart(1));
      await wait();
      await act(async () => calls[0].resolve(13000));
      hook.rerender({ items: between });
      hook.rerender({ items: cart(1) });
      expect(hook.result.current).toEqual({ priced: null, pricing: true, failed: false });
      await wait();
      expect(spy).toHaveBeenCalledTimes(2);
    }
  );

  it('al reintentar un carrito que falló no sigue mostrando el fallo', async () => {
    const { calls } = mockPreview();
    const hook = setup(cart(1));
    await wait();
    await act(async () => calls[0].reject());
    hook.rerender({ items: [] });
    hook.rerender({ items: cart(1) });
    expect(hook.result.current).toEqual({ priced: null, pricing: true, failed: false });
  });

  it('vuelve a pedir el precio si cambia solo el pedido o solo las promociones quitadas', async () => {
    const { spy } = mockPreview();
    const items = cart(2);
    const hook = renderHook(
      ({ orderId, excluded }) => usePricedCart(items, orderId, excluded),
      { initialProps: { orderId: 'o1', excluded: [] as string[] } }
    );
    await wait();
    hook.rerender({ orderId: 'o2', excluded: [] });
    await wait();
    hook.rerender({ orderId: 'o2', excluded: ['isla'] });
    await wait();
    expect(spy.mock.calls.map(([data]) => [data.orderId, data.excludedPromotionIds])).toEqual([
      ['o1', []], ['o2', []], ['o2', ['isla']],
    ]);
  });

  it('avisa cuando la vista previa falla', async () => {
    const { calls } = mockPreview();
    const hook = setup(cart(2));
    await wait();
    await act(async () => calls[0].reject());
    expect(hook.result.current).toEqual({ priced: null, pricing: false, failed: true });
  });
});
