import { ShoppingCart } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ordersApi } from '../../api/orders';
import { tablesApi } from '../../api/tables';
import { recipesApi } from '../../api/costs';
import { CafeTable, Order, OrderItem, Recipe, RecipeCategoryOption, RecipeVariant, TableZoneRecord } from '../../types';
import { formatCOP } from '../../utils/formatCurrency';
import { todayLocal } from '../../utils/formatDate';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import { usePricedCart } from '../../hooks/usePricedCart';
import { PromotionLines } from '../../components/orders/PromotionLines';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { PageLoader } from '../../components/ui/Spinner';
import { TableSelector, TableSummary } from '../../components/orders/TableStep';
import { RecipeStep } from '../../components/orders/RecipeStep';
import { CartPanel, itemKey } from '../../components/orders/CartPanel';
import { BillSplitPanel } from '../../components/billing/BillSplitPanel';
import { newSplit, reconcileSplit, splitLines, SplitState } from '../../utils/billSplit';
import { clearSplit, loadSplit, saveSplit } from '../../utils/splitStorage';

const WALK_IN_ID = 'walk-in';
// Tope que acepta el servidor por línea.
const MAX_QUANTITY = 500;
const walkInTable: CafeTable = {
  _id: WALK_IN_ID,
  name: 'Sin mesa / Mostrador',
  capacity: 1,
  zone: 'walk-in',
  status: 'available',
  createdAt: '',
};

function finalVariantPrice(variant: RecipeVariant) {
  return variant.finalPrice ?? variant.salePrice;
}

function itemTaxAmount(unitPrice: number, taxRate = 0) {
  if (taxRate <= 0) return 0;
  return unitPrice - unitPrice / (1 + taxRate);
}

// El carrito siempre guarda precios normales: el descuento lo pone la vista previa.
// Las líneas guardadas con promoción traen descuento e impuesto ya descontado.
function atListPrice({ discountAmount, ...item }: OrderItem): OrderItem {
  return discountAmount ? { ...item, taxAmount: itemTaxAmount(item.unitPrice, item.taxRate) } : item;
}

const idsKey = (list: Array<{ promotionId: string }>) => JSON.stringify(list.map((p) => p.promotionId).sort());

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [tables, setTables] = useState<CafeTable[]>([]);
  const [zones, setZones] = useState<TableZoneRecord[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [categories, setCategories] = useState<RecipeCategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const [wizardStep, setWizardStep] = useState<'table' | 'recipe'>('table');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [selectedDate, setSelectedDate] = useState(searchParams.get('date') || todayLocal());
  const [selectedCategory, setSelectedCategory] = useState('');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [editingOrderId, setEditingOrderId] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  // Líneas tal como estaban al empezar a editar, para saber si hay cambios.
  const editingItems = useRef<OrderItem[]>([]);
  // Promociones quitadas en este pedido; el nombre permite ofrecer volver a aplicarlas.
  const [excluded, setExcluded] = useState<Array<{ promotionId: string; name: string }>>([]);
  const editingExcluded = useRef('[]');
  // Solo vive en este navegador: nunca se envía con el pedido.
  const [split, setSplit] = useState<SplitState | null>(null);
  const [splitOpen, setSplitOpen] = useState(false);
  const toast = useToast();
  const confirm = useConfirm();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [ordersRes, tablesRes, zonesRes, recipesRes, categoriesRes] = await Promise.all([
        ordersApi.getAll({ page: 1, limit: 50, dateFrom: selectedDate, dateTo: selectedDate }),
        tablesApi.getAll({ date: selectedDate }),
        tablesApi.getZones(),
        recipesApi.getAll({ active: 'true', isSubRecipe: 'false', isProduct: 'true' }),
        recipesApi.getCategories(),
      ]);
      setOrders(ordersRes.data.orders);
      setTables(tablesRes.data);
      setZones(zonesRes.data);
      setRecipes(recipesRes.data);
      setCategories(categoriesRes.data);
      setSelectedCategory((current) =>
        current || categoriesRes.data.find((category) =>
          recipesRes.data.some((recipe) => recipe.category === category.value)
        )?.value || ''
      );
    } catch {
      toast.error('Error al cargar pedidos');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const tableOptions = [walkInTable, ...tables];
  const selectedTable = tableOptions.find((table) => table._id === selectedTableId);
  const editingOrder = orders.find((order) => order._id === editingOrderId);
  const activeCategories = useMemo(
    () => categories.filter((category) => recipes.some((recipe) => recipe.category === category.value)),
    [categories, recipes]
  );

  const categoryLabel = (value: string) =>
    categories.find((category) => category.value === value)?.label ?? value.replace(/_/g, ' ');

  const tableIdOf = (table?: string | CafeTable | null) => typeof table === 'object' && table ? table._id : table || WALK_IN_ID;
  const tableName = (table?: string | CafeTable | null) =>
    !table
      ? 'Sin mesa / Mostrador'
      : typeof table === 'object'
        ? table.name
        : table === WALK_IN_ID
          ? 'Sin mesa / Mostrador'
          : tables.find((item) => item._id === table)?.name || table;

  const excludedIds = excluded.map((p) => p.promotionId);
  const { priced, pricing, failed } = usePricedCart(cart, editingOrderId, excludedIds);
  // Sin precio del servidor todo va a precio normal, nunca con un descuento anterior.
  const pricedItems = priced?.items ?? cart;
  const promotions = priced?.promotions ?? [];
  const cartTotal = priced?.total ?? cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const cartTax = pricedItems.reduce((sum, item) => sum + item.quantity * (item.taxAmount ?? 0), 0);
  const cartNet = cartTotal - cartTax;

  // Al quitar productos se descartan sus asignaciones, para que no reaparezcan
  // si luego se vuelven a agregar.
  useEffect(() => {
    setSplit((current) => current && reconcileSplit(current, splitLines(cart)));
  }, [cart]);

  const openSplit = () => {
    setSplit((current) => current ?? reconcileSplit(newSplit(), splitLines(cart)));
    setSplitOpen(true);
  };

  const excludePromotion = (promotionId: string) => {
    const name = promotions.find((p) => p.promotionId === promotionId)?.name ?? '';
    setExcluded((prev) => [...prev.filter((p) => p.promotionId !== promotionId), { promotionId, name }]);
  };

  const restorePromotion = (promotionId: string) => {
    setExcluded((prev) => prev.filter((p) => p.promotionId !== promotionId));
  };

  const removeSplit = () => {
    setSplit(null);
    setSplitOpen(false);
  };

  const keepSplit = (orderId: string) => {
    const lines = splitLines(cart);
    if (split && lines.length > 0) saveSplit(orderId, reconcileSplit(split, lines));
    else clearSplit(orderId);
  };

  const handleSelectTable = (tableId: string) => {
    setSelectedTableId(tableId);
    setWizardStep('recipe');
  };

  const addRecipeVariant = (recipe: Recipe, variant: RecipeVariant) => {
    const unitPrice = finalVariantPrice(variant);
    if (unitPrice <= 0) {
      toast.error('Esta receta no tiene precio de venta');
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === recipe._id && item.variantSize === variant.size && !item.complimentary);
      if (existing) {
        return prev.map((item) =>
          item.productId === recipe._id && item.variantSize === variant.size && !item.complimentary
            ? { ...item, quantity: Math.min(MAX_QUANTITY, item.quantity + 1) }
            : item
        );
      }
      return [
        ...prev,
        {
          productId: recipe._id,
          productName: `${recipe.name} ${variant.size}`,
          quantity: 1,
          unitPrice,
          productType: 'recipe',
          variantSize: variant.size,
          taxType: variant.taxType ?? 'NONE',
          taxRate: variant.taxRate ?? 0,
          taxAmount: itemTaxAmount(unitPrice, variant.taxRate ?? 0),
        },
      ];
    });
  };

  const changeQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => itemKey(item) === key ? { ...item, quantity: Math.min(MAX_QUANTITY, item.quantity + delta) } : item)
        .filter((item) => item.quantity > 0)
    );
  };

  // Cortesía: la línea pasa a $0 pero conserva producto y cantidad, así que el
  // backend descuenta los mismos insumos. Si solo se regalan algunas unidades,
  // la línea se parte en una pagada y una de cortesía.
  const markComplimentary = (key: string, units: number, reason: string) => {
    setCart((prev) => {
      const source = prev.find((item) => itemKey(item) === key);
      if (!source) return prev;
      const compKey = `${key}:comp`;
      const gift: OrderItem = {
        ...source,
        quantity: units,
        complimentary: true,
        complimentaryReason: reason,
        originalUnitPrice: source.unitPrice,
        originalTaxAmount: source.taxAmount ?? 0,
        unitPrice: 0,
        taxAmount: 0,
      };
      const rest = prev
        .map((item) => (itemKey(item) === key ? { ...item, quantity: item.quantity - units } : item))
        .filter((item) => item.quantity > 0);
      const existing = rest.find((item) => itemKey(item) === compKey);
      if (existing) {
        return rest.map((item) =>
          itemKey(item) === compKey
            ? {
                ...item,
                quantity: item.quantity + units,
                complimentaryReason: item.complimentaryReason === reason ? reason : `${item.complimentaryReason}; ${reason}`,
              }
            : item
        );
      }
      return [...rest, gift];
    });
  };

  const unmarkComplimentary = (key: string) => {
    setCart((prev) => {
      const gift = prev.find((item) => itemKey(item) === key);
      if (!gift) return prev;
      const { complimentary, complimentaryReason, complimentaryBy, originalUnitPrice, originalTaxAmount, ...rest } = gift;
      void complimentary; void complimentaryReason; void complimentaryBy;
      const restored: OrderItem = { ...rest, unitPrice: originalUnitPrice ?? 0, taxAmount: originalTaxAmount ?? 0 };
      const others = prev.filter((item) => itemKey(item) !== key);
      const paid = others.find((item) => itemKey(item) === itemKey(restored));
      if (paid) {
        return others.map((item) => (itemKey(item) === itemKey(restored) ? { ...item, quantity: item.quantity + restored.quantity } : item));
      }
      return [...others, restored];
    });
  };

  const removeItem = (key: string) => {
    setCart((prev) => prev.filter((item) => itemKey(item) !== key));
  };

  const resetOrderForm = () => {
    setSelectedTableId('');
    setCart([]);
    setEditingOrderId('');
    setExcluded([]);
    setConfirmOpen(false);
    setSplit(null);
    setSplitOpen(false);
    setWizardStep('table');
    setRecipeSearch('');
  };

  const startEditOrder = (order: Order) => {
    setEditingOrderId(order._id);
    editingItems.current = order.items.map(atListPrice);
    setSelectedTableId(tableIdOf(order.tableId));
    setCart(editingItems.current);
    const removed = (order.excludedPromotions ?? []).map(({ promotionId, name }) => ({ promotionId, name }));
    setExcluded(removed);
    editingExcluded.current = idsKey(removed);
    setSplit(loadSplit(order._id));
    setWizardStep('recipe');
    setRecipeSearch('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Reached via "Editar" on Pedidos activos (?edit=<orderId>) — once that
  // order shows up in the day's fetched list, drop straight into editing it.
  useEffect(() => {
    const editId = searchParams.get('edit');
    if (!editId || editingOrderId) return;
    const order = orders.find((o) => o._id === editId);
    if (order) {
      startEditOrder(order);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('edit');
        return next;
      }, { replace: true });
    }
  }, [searchParams, orders, editingOrderId]);

  // El pedido se pide por id: puede no estar entre los 50 que carga la pantalla.
  const editTableOrder = async (table: CafeTable) => {
    const orderId = table.currentOrderId;
    if (!orderId) return;
    // Sin guardar: un pedido nuevo con productos, o cambios sobre el que se edita.
    const unsaved = editingOrderId
      ? JSON.stringify(cart) !== JSON.stringify(editingItems.current) || idsKey(excluded) !== editingExcluded.current
      : cart.length > 0;
    if (unsaved && !(await confirm({
      message: 'Se descartarán los productos que aún no has confirmado.',
      confirmLabel: 'Descartar y editar',
    }))) return;
    try {
      const res = await ordersApi.getOne(orderId);
      startEditOrder(res.data);
    } catch {
      toast.error('Error al abrir el pedido');
    }
  };

  const handleSaveOrder = async () => {
    if (!selectedTableId || cart.length === 0) {
      toast.error('Selecciona una mesa y al menos una receta');
      return;
    }
    setCreating(true);
    // El servidor recalcula al guardar: si cambió el total, quien atiende debe saberlo.
    const savedMessage = (message: string, total?: number) =>
      typeof total === 'number' && Math.round(total) !== Math.round(cartTotal)
        ? `${message}. El total quedó en ${formatCOP(total)}`
        : message;
    try {
      if (editingOrderId) {
        const res = await ordersApi.update(editingOrderId, {
          tableId: selectedTableId === WALK_IN_ID ? null : selectedTableId,
          orderType: selectedTableId === WALK_IN_ID ? 'walk-in' : 'table',
          serviceDate: selectedDate,
          items: cart,
          excludedPromotionIds: excludedIds,
        });
        keepSplit(editingOrderId);
        toast.success(savedMessage('Pedido actualizado', res.data.total));
      } else {
        const res = await ordersApi.create({
          tableId: selectedTableId === WALK_IN_ID ? null : selectedTableId,
          orderType: selectedTableId === WALK_IN_ID ? 'walk-in' : 'table',
          serviceDate: selectedDate,
          items: cart,
          excludedPromotionIds: excludedIds,
        });
        keepSplit(res.data._id);
        toast.success(savedMessage('Pedido creado', res.data.total));
      }
      resetOrderForm();
      fetchData();
    } catch {
      toast.error(editingOrderId ? 'Error al actualizar pedido' : 'Error al crear pedido');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-body text-2xl font-bold text-island-dark">Pedidos</h1>
          <p className="text-island-dark/70 font-body text-sm">
            {editingOrderId
              ? `Editando pedido de ${editingOrder ? tableName(editingOrder.tableId) : 'mesa'}`
              : 'Elige la mesa y luego busca o filtra las recetas para agregar.'}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="card px-4 py-3 sm:w-56">
            <label className="text-xs text-island-dark/70 font-body">Fecha del pedido</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value || todayLocal())}
              className="mt-1 w-full bg-transparent font-body font-semibold text-island-dark outline-none"
            />
          </div>
          <div className="card px-4 py-3 flex items-center gap-3">
            <ShoppingCart size={18} className="text-island-blue" />
            <div>
              <p className="text-xs text-island-dark/70 font-body">Pedido actual</p>
              <p className="font-body font-semibold text-island-dark">{cart.length} producto(s) · {formatCOP(cartTotal)}</p>
            </div>
            <Button
              size="sm"
              disabled={!selectedTableId || cart.length === 0 || pricing}
              onClick={() => setConfirmOpen(true)}
            >
              {editingOrderId ? 'Actualizar' : 'Confirmar'}
            </Button>
            {editingOrderId && (
              <Button variant="secondary" size="sm" onClick={resetOrderForm}>Cancelar edición</Button>
            )}
          </div>
        </div>
      </div>

      {wizardStep === 'table' ? (
        <section className="space-y-3">
          <h2 className="font-body text-lg font-semibold text-island-dark">1. Mesa</h2>
          <TableSelector
            tableOptions={tableOptions}
            zones={zones}
            selectedTableId={selectedTableId}
            editingOrder={editingOrder}
            walkInId={WALK_IN_ID}
            tableIdOf={tableIdOf}
            onSelect={handleSelectTable}
            onEdit={editTableOrder}
          />
        </section>
      ) : (
        <section className="grid xl:grid-cols-[minmax(0,1fr)_22rem] gap-4 items-start">
          <div className="space-y-4">
            <TableSummary table={selectedTable} onChange={() => setWizardStep('table')} />
            <RecipeStep
              recipes={recipes}
              activeCategories={activeCategories}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              search={recipeSearch}
              onSearchChange={setRecipeSearch}
              categoryLabel={categoryLabel}
              onAddVariant={addRecipeVariant}
            />
          </div>
          <CartPanel
            cart={cart}
            cartTotal={cartTotal}
            cartTax={cartTax}
            cartNet={cartNet}
            promotions={promotions}
            excluded={excluded}
            onExclude={excludePromotion}
            onRestore={restorePromotion}
            pricingFailed={failed}
            hasTable={!!selectedTable}
            editingOrderId={editingOrderId}
            onClear={() => {
              setCart([]);
              setSplit(null);
              // Un pedido nuevo vacío es de otro cliente: no hereda las promociones quitadas.
              if (!editingOrderId) setExcluded([]);
            }}
            onChangeQty={changeQty}
            onRemoveItem={removeItem}
            onComplimentary={markComplimentary}
            onRemoveComplimentary={unmarkComplimentary}
            onConfirm={() => setConfirmOpen(true)}
            onSplit={openSplit}
            disabled={!selectedTableId || cart.length === 0 || pricing}
          />
        </section>
      )}

      <Modal isOpen={splitOpen && !!split} onClose={() => setSplitOpen(false)} title="Dividir cuenta" size="lg">
        {split && (
          <div className="space-y-4">
            <BillSplitPanel lines={splitLines(pricedItems)} total={cartTotal} value={split} onChange={setSplit} showPayment={false} />
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={removeSplit}>Quitar división</Button>
              <Button onClick={() => setSplitOpen(false)}>Listo</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={confirmOpen} onClose={() => setConfirmOpen(false)} title={editingOrderId ? 'Actualizar pedido' : 'Confirmar pedido'} size="lg">
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3 text-sm font-body">
            <div className="rounded-lg bg-gray-100 p-3">
              <p className="text-island-dark/70">Mesa</p>
              <p className="font-semibold text-island-dark">{selectedTable?.name ?? 'Sin mesa'}</p>
            </div>
            <div className="rounded-lg bg-gray-100 p-3">
              <p className="text-island-dark/70">Total</p>
              <p className="font-semibold text-island-dark">{formatCOP(cartTotal)}</p>
            </div>
          </div>
          <div className="border border-island-blue/20 rounded-lg overflow-hidden">
            {cart.map((item) => (
              <div key={itemKey(item)} className="flex items-center justify-between gap-3 px-4 py-3 border-b border-island-blue/20 last:border-0 text-sm font-body">
                <span>{item.productName} x {item.quantity}</span>
                <span className="font-medium text-island-dark">{formatCOP(item.quantity * item.unitPrice)}</span>
              </div>
            ))}
          </div>
          {promotions.length > 0 && (
            <div className="px-4 space-y-1 text-sm">
              <PromotionLines promotions={promotions} />
            </div>
          )}
          {failed && (
            <p className="text-sm text-warning-ink font-body">No se pudieron calcular las promociones; se aplicarán al guardar</p>
          )}
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Seguir editando</Button>
            <Button loading={creating} disabled={pricing} onClick={handleSaveOrder}>{editingOrderId ? 'Guardar cambios' : 'Crear pedido'}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
