import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AppliedPromotion } from '../../types';
import { CartPanel } from './CartPanel';

const promo: AppliedPromotion = {
  promotionId: 'isla', name: 'Isla Morena', groups: [], benefit: { type: 'fixed_price', value: 22000 },
  times: 1, amount: 4000, units: [],
};
const noop = () => {};

function renderCart(props: Partial<Parameters<typeof CartPanel>[0]> = {}) {
  render(
    <CartPanel
      cart={[{ productId: 'isla', productName: 'Isla Morena', quantity: 2, unitPrice: 13000 }]}
      cartTotal={22000} cartTax={0} cartNet={22000}
      promotions={[]} excluded={[]} onExclude={noop} onRestore={noop}
      hasTable editingOrderId="" disabled={false}
      onClear={noop} onChangeQty={noop} onRemoveItem={noop} onComplimentary={noop}
      onRemoveComplimentary={noop} onConfirm={noop} onSplit={noop}
      {...props}
    />
  );
  return userEvent.setup();
}

describe('CartPanel: promociones', () => {
  it('muestra la promoción aplicada y permite quitarla', async () => {
    const onExclude = vi.fn();
    const user = renderCart({ promotions: [promo], onExclude });
    expect(screen.getByText('Promo Isla Morena')).toBeInTheDocument();
    expect(screen.getByText(/^-\$\s?4\.000$/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Quitar promoción Isla Morena' }));
    expect(onExclude).toHaveBeenCalledWith('isla');
  });

  it('permite volver a aplicar una promoción quitada', async () => {
    const onRestore = vi.fn();
    const user = renderCart({ excluded: [{ promotionId: 'isla', name: 'Isla Morena' }], onRestore });
    await user.click(screen.getByRole('button', { name: 'Volver a aplicar Isla Morena' }));
    expect(onRestore).toHaveBeenCalledWith('isla');
  });

  it('avisa si no se pudieron calcular las promociones', () => {
    renderCart({ pricingFailed: true });
    expect(screen.getByText('No se pudieron calcular las promociones; se aplicarán al guardar')).toBeInTheDocument();
  });
});
