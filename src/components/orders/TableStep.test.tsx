import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CafeTable } from '../../types';
import { TableSelector } from './TableStep';

const table = (_id: string, extra: Partial<CafeTable>) =>
  ({ _id, name: _id, capacity: 2, zone: 'x', status: 'available', ...extra }) as CafeTable;

describe('TableSelector', () => {
  it('una mesa con pedido no se puede elegir, pero sí editar su pedido', async () => {
    const onSelect = vi.fn();
    const onEdit = vi.fn();
    const busy = table('Mesa 2', { status: 'occupied', currentOrderId: 'o1' });
    render(
      <TableSelector
        tableOptions={[table('Mesa 1', {}), busy]}
        zones={[]}
        selectedTableId=""
        walkInId="walk-in"
        tableIdOf={(value) => String(value)}
        onSelect={onSelect}
        onEdit={onEdit}
      />
    );
    expect(screen.queryByRole('button', { name: /^Mesa 2/ })).not.toBeInTheDocument();
    // Un aria-disabled en la tarjeta deshabilitaría también "Editar pedido".
    expect(screen.getByRole('group', { name: 'Mesa 2 ocupada' })).not.toHaveAttribute('aria-disabled');
    await userEvent.click(screen.getByRole('button', { name: 'Editar pedido de Mesa 2' }));
    expect(onEdit).toHaveBeenCalledWith(busy);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
