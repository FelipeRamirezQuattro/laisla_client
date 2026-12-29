import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { newSplit, SplitLine } from '../../utils/billSplit';
import { formatCOP } from '../../utils/formatCurrency';
import { BillSplitPanel } from './BillSplitPanel';

const lines: SplitLine[] = [
  { key: 'cafe:', name: 'Café', quantity: 1, amount: 5000 },
  { key: 'jugo:', name: 'Jugo', quantity: 1, amount: 7000 },
];
// Testing Library normaliza los espacios duros de formatCOP.
const money = (value: number) => formatCOP(value).replace(/\s/g, ' ');

function Harness({ showPayment = false }: { showPayment?: boolean }) {
  const [value, setValue] = useState(newSplit());
  return <BillSplitPanel lines={lines} total={12000} value={value} onChange={setValue} showPayment={showPayment} />;
}

describe('BillSplitPanel', () => {
  it('partes iguales muestra el monto de cada parte', () => {
    render(<Harness />);
    expect(screen.getAllByText(money(6000))).toHaveLength(2);
  });

  it('por persona: asignar un producto deja el resto sin asignar', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Por persona' }));
    await user.click(screen.getByRole('button', { name: 'Agregar persona' }));
    await user.type(screen.getByLabelText('Nombre de la persona 1'), 'Ana');
    await user.click(within(screen.getByRole('group', { name: 'Café' })).getByRole('button', { name: 'Ana' }));
    expect(screen.getByText(`Sin asignar: ${money(7000)}`)).toBeInTheDocument();
    expect(screen.getByText(money(5000), { selector: '[data-share]' })).toBeInTheDocument();
  });

  it('solo pide método de pago y "Pagó" al cobrar', () => {
    const { unmount } = render(<Harness />);
    expect(screen.queryByLabelText('Método de pago')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Pagó')).not.toBeInTheDocument();
    unmount();
    render(<Harness showPayment />);
    expect(screen.getAllByLabelText('Método de pago')).toHaveLength(2);
    expect(screen.getAllByLabelText('Pagó')).toHaveLength(2);
  });

  it('"Pagó" solo se mantiene mientras el monto sea el mismo', async () => {
    const user = userEvent.setup();
    render(<Harness showPayment />);
    await user.click(screen.getAllByLabelText('Pagó')[0]);
    await user.click(screen.getByRole('button', { name: 'Más personas' }));
    expect(screen.getAllByLabelText('Pagó')[0]).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Menos personas' }));
    expect(screen.getAllByLabelText('Pagó')[0]).toBeChecked();
  });
});
