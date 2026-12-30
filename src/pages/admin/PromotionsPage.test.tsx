import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PromotionsPage } from './PromotionsPage';

const api = vi.hoisted(() => ({
  getAll: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  setActive: vi.fn(),
  remove: vi.fn(),
  pendingDaily: vi.fn(),
  dailySuggestion: vi.fn(),
  setDailyPick: vi.fn(),
}));
const getRecipes = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const confirm = vi.hoisted(() => vi.fn());

vi.mock('../../api/promotions', () => ({ promotionsApi: api }));
vi.mock('../../api/costs', () => ({ recipesApi: { getAll: getRecipes } }));
vi.mock('../../hooks/useToast', () => ({ useToast: () => toast }));
vi.mock('../../hooks/useConfirm', () => ({ useConfirm: () => confirm }));

const recipes = [
  { _id: 'isla', name: 'Isla Morena', variants: [{ size: '8OZ' }, { size: '12OZ' }] },
  { _id: 'zanahoria', name: 'Torta de zanahoria', variants: [{ size: 'UND' }] },
  { _id: 'chocolate', name: 'Torta de chocolate', variants: [{ size: 'UND' }] },
];

const islaPromo = {
  _id: 'p1',
  name: '2 Isla Morena',
  kind: 'standard',
  active: true,
  groups: [{ quantity: 2, options: [{ recipeId: 'isla' }] }],
  benefit: { type: 'fixed_price', value: 22000 },
};

const dailyPromo = {
  _id: 'd1',
  name: 'Torta del día',
  kind: 'daily',
  active: true,
  groups: [{ quantity: 1, options: [{ recipeId: 'zanahoria' }, { recipeId: 'chocolate' }] }],
  benefit: { type: 'percent', value: 20 },
};

const serverError = (status: number, data: unknown) => ({ response: { status, data } });
const card = (name: string) => screen.findByRole('article', { name });

describe('PromotionsPage', () => {
  beforeEach(() => {
    api.getAll.mockResolvedValue({ data: [] });
    getRecipes.mockResolvedValue({ data: recipes });
    confirm.mockResolvedValue(true);
  });

  it('asks only for active products of the menu', async () => {
    render(<PromotionsPage />);
    expect(await screen.findByText('Todavía no hay promociones.')).toBeInTheDocument();
    expect(getRecipes).toHaveBeenCalledWith({ active: 'true', isSubRecipe: 'false', isProduct: 'true' });
  });

  it('creates the "2 Isla Morena" promotion', async () => {
    api.create.mockResolvedValue({ data: islaPromo });
    render(<PromotionsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva promoción' }));

    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: '2 Isla Morena' } });
    fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '2' } });
    fireEvent.focus(screen.getByRole('combobox', { name: 'Agregar producto' }));
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Isla Morena' }));
    fireEvent.change(screen.getByLabelText('Precio final ($)'), { target: { value: '22000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));

    await waitFor(() => expect(api.create).toHaveBeenCalledWith({
      name: '2 Isla Morena',
      kind: 'standard',
      groups: [{ quantity: 2, options: [{ recipeId: 'isla' }] }],
      benefit: { type: 'fixed_price', value: 22000 },
    }));
    expect(await card('2 Isla Morena')).toBeInTheDocument();
  });

  it('keeps sizes and dates when editing, and shows the server message on error', async () => {
    api.getAll.mockResolvedValue({ data: [islaPromo] });
    api.update.mockRejectedValue(serverError(400, { error: 'La fecha final no puede ser anterior a la inicial' }));
    render(<PromotionsPage />);
    fireEvent.click(within(await card('2 Isla Morena')).getByRole('button', { name: 'Editar' }));

    fireEvent.change(screen.getByLabelText('Tamaño de Isla Morena'), { target: { value: '12OZ' } });
    fireEvent.change(screen.getByLabelText('Desde (opcional)'), { target: { value: '2026-12-30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('La fecha final no puede ser anterior a la inicial'));
    expect(api.update).toHaveBeenCalledWith('p1', {
      name: '2 Isla Morena',
      kind: 'standard',
      startDate: '2026-12-30',
      groups: [{ quantity: 2, options: [{ recipeId: 'isla', variantSize: '12OZ' }] }],
      benefit: { type: 'fixed_price', value: 22000 },
    });
    expect(screen.getByLabelText('Nombre')).toBeInTheDocument();
  });

  it('shows the open tables on a 409 and keeps the switch on', async () => {
    api.getAll.mockResolvedValue({ data: [islaPromo] });
    api.setActive.mockRejectedValue(serverError(409, {
      error: 'La promoción está en pedidos abiertos',
      orders: [
        { _id: 'o1', tableName: 'Mesa 4', createdAt: '2026-12-30T15:00:00Z' },
        { _id: 'o2', tableName: 'Para llevar', createdAt: '2026-12-30T16:00:00Z' },
      ],
    }));
    render(<PromotionsPage />);
    const toggle = within(await card('2 Isla Morena')).getByRole('switch');
    fireEvent.click(toggle);

    expect(await screen.findByText('La promoción está en pedidos abiertos')).toBeInTheDocument();
    expect(screen.getByText(/Mesa 4/)).toBeInTheDocument();
    expect(screen.getByText(/Para llevar/)).toBeInTheDocument();
    expect(api.setActive).toHaveBeenCalledWith('p1', false);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
  });

  it('deletes only after confirming', async () => {
    api.getAll.mockResolvedValue({ data: [islaPromo] });
    api.remove.mockResolvedValue({});
    confirm.mockResolvedValueOnce(false);
    render(<PromotionsPage />);
    const button = within(await card('2 Isla Morena')).getByRole('button', { name: 'Eliminar' });

    fireEvent.click(button);
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(api.remove).not.toHaveBeenCalled();

    fireEvent.click(button);
    expect(await screen.findByText('Todavía no hay promociones.')).toBeInTheDocument();
    expect(api.remove).toHaveBeenCalledWith('p1');
  });

  it('labels a recipe that is no longer available', async () => {
    api.getAll.mockResolvedValue({
      data: [{ ...islaPromo, groups: [{ quantity: 2, options: [{ recipeId: 'borrada' }] }] }],
    });
    render(<PromotionsPage />);
    expect(within(await card('2 Isla Morena')).getByText(/Receta no disponible/)).toBeInTheDocument();
  });

  it('preselects the suggested cake and confirms it for today', async () => {
    api.getAll.mockResolvedValue({ data: [dailyPromo] });
    api.dailySuggestion.mockResolvedValue({ data: { recipeId: 'chocolate' } });
    api.setDailyPick.mockResolvedValue({
      data: { ...dailyPromo, dailyPick: { date: '2000-01-01', recipeId: 'chocolate' } },
    });
    render(<PromotionsPage />);
    const select = await screen.findByLabelText('Torta de hoy');
    await waitFor(() => expect(select).toHaveDisplayValue('Torta de chocolate'));

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar para hoy' }));
    await waitFor(() => expect(api.setDailyPick).toHaveBeenCalledWith('d1', { recipeId: 'chocolate' }));
  });

  const openNewForm = async () => {
    render(<PromotionsPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nueva promoción' }));
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Promo' } });
  };

  it('reads "22.000" as twenty-two thousand and previews it', async () => {
    api.create.mockResolvedValue({ data: islaPromo });
    await openNewForm();
    const price = screen.getByLabelText('Precio final ($)');
    expect(price).toHaveAttribute('inputmode', 'numeric');

    fireEvent.change(price, { target: { value: '22.000' } });
    expect(price).toHaveValue('22000');
    expect(screen.getByText(/\$\s?22\.000/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));

    await waitFor(() => expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({ benefit: { type: 'fixed_price', value: 22000 } }),
    ));
  });

  it('rejects a price under $100', async () => {
    await openNewForm();
    fireEvent.change(screen.getByLabelText('Precio final ($)'), { target: { value: '22' } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear' }));

    expect(screen.getByText(/El precio final debe ser de al menos \$\s?100/)).toBeInTheDocument();
    expect(api.create).not.toHaveBeenCalled();
  });

  it('clears the value when the benefit type changes', async () => {
    await openNewForm();
    const type = screen.getByLabelText('Beneficio');
    fireEvent.change(type, { target: { value: 'percent' } });
    fireEvent.change(screen.getByLabelText('Descuento (%)'), { target: { value: '20' } });
    fireEvent.change(type, { target: { value: 'fixed_price' } });

    expect(screen.getByLabelText('Precio final ($)')).toHaveValue('');
  });

  it('shows the saved price when editing', async () => {
    api.getAll.mockResolvedValue({ data: [islaPromo] });
    render(<PromotionsPage />);
    fireEvent.click(within(await card('2 Isla Morena')).getByRole('button', { name: 'Editar' }));

    expect(screen.getByLabelText('Precio final ($)')).toHaveValue('22000');
  });

  it('does not offer a suggested cake that is no longer available', async () => {
    getRecipes.mockResolvedValue({ data: recipes.filter((r) => r._id !== 'chocolate') });
    api.getAll.mockResolvedValue({ data: [dailyPromo] });
    api.dailySuggestion.mockResolvedValue({ data: { recipeId: 'chocolate' } });
    render(<PromotionsPage />);

    expect(await screen.findByText(/sugerida ya no está disponible/)).toBeInTheDocument();
    const select = screen.getByLabelText('Torta de hoy');
    expect(select).toHaveValue('');
    expect(within(select).queryByRole('option', { name: 'Receta no disponible' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar para hoy' })).toBeDisabled();

    fireEvent.change(select, { target: { value: 'zanahoria|' } });
    expect(screen.getByRole('button', { name: 'Confirmar para hoy' })).toBeEnabled();
  });

  it('says so when no candidate cake is available', async () => {
    getRecipes.mockResolvedValue({ data: [recipes[0]] });
    api.getAll.mockResolvedValue({ data: [dailyPromo] });
    render(<PromotionsPage />);

    expect(await screen.findByText(/Ninguna de las tortas candidatas está disponible/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar para hoy' })).toBeDisabled();
  });
});
