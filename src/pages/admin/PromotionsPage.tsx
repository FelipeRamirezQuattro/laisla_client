import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { promotionsApi, type BlockingOrder } from '../../api/promotions';
import { recipesApi } from '../../api/costs';
import { DailyPick } from '../../components/promotions/DailyPick';
import { PromotionForm } from '../../components/promotions/PromotionForm';
import { errorMessage, optionLabel } from '../../components/promotions/labels';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { PageLoader } from '../../components/ui/Spinner';
import { Switch } from '../../components/ui/Switch';
import { useConfirm } from '../../hooks/useConfirm';
import { useToast } from '../../hooks/useToast';
import type { Promotion, PromotionInput, Recipe } from '../../types';
import { formatCOP } from '../../utils/formatCurrency';

const shortDate = (date: string) => date.split('-').reverse().join('/');

const validity = ({ startDate, endDate }: Promotion) => {
  if (startDate && endDate) return `Del ${shortDate(startDate)} al ${shortDate(endDate)}`;
  if (startDate) return `Desde el ${shortDate(startDate)}`;
  return endDate ? `Hasta el ${shortDate(endDate)}` : 'Sin fecha límite';
};

const benefitLabel = ({ benefit }: Promotion) =>
  benefit.type === 'percent' ? `${benefit.value}% de descuento` : `Precio final ${formatCOP(benefit.value)}`;

const orderTime = (createdAt: string) =>
  new Date(createdAt).toLocaleString('es-CO', {
    timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });

interface Blocked { message: string; orders: BlockingOrder[] }

export function PromotionsPage() {
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  // undefined = formulario cerrado; null = promoción nueva.
  const [editing, setEditing] = useState<Promotion | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState('');
  const [blocked, setBlocked] = useState<Blocked | null>(null);
  const toast = useToast();
  const confirm = useConfirm();

  useEffect(() => {
    // Se cargan juntas para no marcar productos como "no disponibles" mientras llegan las recetas.
    Promise.all([
      promotionsApi.getAll(),
      recipesApi.getAll({ active: 'true', isSubRecipe: 'false', isProduct: 'true' }),
    ])
      .then(([promotionsRes, recipesRes]) => {
        setPromotions(promotionsRes.data);
        setRecipes(recipesRes.data);
      })
      .catch((err) => setLoadError(errorMessage(err, 'No se pudieron cargar las promociones')))
      .finally(() => setLoading(false));
  }, []);

  const replace = (saved: Promotion) =>
    setPromotions((current) => current.map((p) => (p._id === saved._id ? saved : p)));

  const showError = (error: unknown, fallback: string) => {
    const response = (error as { response?: { status?: number; data?: { orders?: BlockingOrder[] } } })?.response;
    const message = errorMessage(error, fallback);
    if (response?.status === 409 && response.data?.orders) setBlocked({ message, orders: response.data.orders });
    else toast.error(message);
  };

  const handleSubmit = async (input: PromotionInput) => {
    setSaving(true);
    try {
      if (editing) {
        replace((await promotionsApi.update(editing._id, input)).data);
        toast.success('Promoción actualizada');
      } else {
        const { data } = await promotionsApi.create(input);
        setPromotions((current) => [data, ...current]);
        toast.success('Promoción creada. Actívala cuando quieras aplicarla.');
      }
      setEditing(undefined);
    } catch (error) {
      showError(error, 'No se pudo guardar la promoción');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (promotion: Promotion, active: boolean) => {
    setTogglingId(promotion._id);
    try {
      replace((await promotionsApi.setActive(promotion._id, active)).data);
      toast.success(active ? 'Promoción activada' : 'Promoción desactivada');
    } catch (error) {
      showError(error, 'No se pudo cambiar el estado de la promoción');
    } finally {
      setTogglingId('');
    }
  };

  const handleDelete = async (promotion: Promotion) => {
    if (!(await confirm(`¿Eliminar la promoción "${promotion.name}"?`))) return;
    try {
      await promotionsApi.remove(promotion._id);
      setPromotions((current) => current.filter((p) => p._id !== promotion._id));
      toast.success('Promoción eliminada');
    } catch (error) {
      showError(error, 'No se pudo eliminar la promoción');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-body text-2xl font-bold text-island-dark">Promociones</h1>
          <p className="text-island-dark/70 font-body text-sm">Las promociones activas se aplican solas en los pedidos.</p>
        </div>
        {!loading && !loadError && (
          <Button onClick={() => setEditing(null)} icon={<Plus size={15} />}>Nueva promoción</Button>
        )}
      </div>

      {loading ? <PageLoader /> : loadError ? (
        <p className="card text-error-ink font-body text-sm">{loadError}</p>
      ) : promotions.length === 0 ? (
        <p className="card text-center text-island-dark/70 font-body text-sm">Todavía no hay promociones.</p>
      ) : (
        <div className="space-y-3">
          {promotions.map((promotion) => (
            <article key={promotion._id} aria-label={promotion.name} className="card space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="font-body">
                  <h2 className="font-semibold text-island-dark">{promotion.name}</h2>
                  <p className="text-sm text-island-dark">{benefitLabel(promotion)}</p>
                  <ul className="text-sm text-island-dark/70">
                    {promotion.groups.map((group, index) => (
                      <li key={index}>
                        {group.quantity} × {group.options.map((option) => optionLabel(recipes, option)).join(' o ')}
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-island-dark/70">{validity(promotion)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={promotion.active}
                    disabled={togglingId === promotion._id}
                    label={promotion.active ? 'Activa' : 'Inactiva'}
                    onChange={(active) => handleToggle(promotion, active)}
                  />
                  <Button variant="ghost" size="sm" onClick={() => setEditing(promotion)}>Editar</Button>
                  <Button variant="danger" size="sm" onClick={() => handleDelete(promotion)}>Eliminar</Button>
                </div>
              </div>
              {promotion.kind === 'daily' && (
                // La clave reinicia la selección si cambian las candidatas o la elección guardada.
                <DailyPick
                  key={JSON.stringify([promotion.groups, promotion.dailyPick])}
                  promotion={promotion}
                  recipes={recipes}
                  onSaved={replace}
                />
              )}
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={editing !== undefined}
        onClose={() => setEditing(undefined)}
        title={editing ? 'Editar promoción' : 'Nueva promoción'}
        size="xl"
      >
        <PromotionForm
          promotion={editing ?? null}
          recipes={recipes}
          saving={saving}
          onSubmit={handleSubmit}
          onCancel={() => setEditing(undefined)}
        />
      </Modal>

      <Modal isOpen={!!blocked} onClose={() => setBlocked(null)} title="No se puede cambiar todavía">
        <div className="space-y-3 font-body text-sm text-island-dark">
          <p className="font-semibold">{blocked?.message}</p>
          <ul className="list-disc pl-5">
            {blocked?.orders.map((order) => (
              <li key={order._id}>{order.tableName} · {orderTime(order.createdAt)}</li>
            ))}
          </ul>
          <p className="text-island-dark/70">Factura o cancela esos pedidos, o quítales la promoción, y vuelve a intentarlo.</p>
          <div className="flex justify-end">
            <Button onClick={() => setBlocked(null)}>Entendido</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
