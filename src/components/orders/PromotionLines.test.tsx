import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AppliedPromotion } from '../../types';
import { formatCOP } from '../../utils/formatCurrency';
import { PromotionLines } from './PromotionLines';

const promo: AppliedPromotion = {
  promotionId: 'isla',
  name: 'Isla Morena',
  groups: [{ quantity: 2, options: [{ recipeId: 'r1' }] }],
  benefit: { type: 'fixed_price', value: 22000 },
  times: 1,
  amount: 4000,
  units: [{ recipeId: 'r1', variantSize: '', quantity: 2 }],
};
// Testing Library normaliza los espacios duros de formatCOP.
const money = (value: number) => formatCOP(value).replace(/\s/g, ' ');

describe('PromotionLines', () => {
  it('muestra una fila por promoción con el descuento en negativo', () => {
    render(<PromotionLines promotions={[promo]} />);
    expect(screen.getByText('Promo Isla Morena')).toBeInTheDocument();
    expect(screen.getByText(`-${money(4000)}`)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('no antepone "Promo" si el nombre ya empieza así', () => {
    render(<PromotionLines promotions={[{ ...promo, name: 'Promo Coronas' }]} />);
    expect(screen.getByText('Promo Coronas')).toBeInTheDocument();
  });

  it('permite quitar la promoción', async () => {
    const onRemove = vi.fn();
    render(<PromotionLines promotions={[promo]} onRemove={onRemove} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Quitar promoción Isla Morena' }));
    expect(onRemove).toHaveBeenCalledWith('isla');
  });
});
