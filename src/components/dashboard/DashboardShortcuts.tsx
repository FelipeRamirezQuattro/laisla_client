import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ChefHat, ChevronRight, Package } from 'lucide-react';
import { promotionsApi } from '../../api/promotions';
import { useAuthStore } from '../../store/authStore';

const SHORTCUTS = [
  { to: '/admin/costos/recetas', label: 'Recetas', Icon: ChefHat },
  { to: '/admin/costos/inventario/catalogo', label: 'Insumos', Icon: Package },
];

/** Admin-only shortcuts at the top of the dashboard, plus the unconfirmed "torta del día" notice. */
export function DashboardShortcuts() {
  const { isAdmin } = useAuthStore();
  const [dailyPending, setDailyPending] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    promotionsApi.pendingDaily().then((res) => setDailyPending(res.data.length > 0)).catch(() => {});
  }, [isAdmin]);

  if (!isAdmin) return null;

  return (
    <div className="space-y-3">
      <nav aria-label="Accesos directos" className="grid grid-cols-2 gap-3 sm:max-w-md">
        {SHORTCUTS.map(({ to, label, Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-island-blue px-4 py-3 font-body font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
          >
            <Icon size={20} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      {dailyPending && (
        <Link
          to="/admin/promociones"
          className="flex items-center gap-3 rounded-xl border border-warning bg-warning-tint px-4 py-3"
        >
          <AlertTriangle size={18} className="shrink-0 text-warning-ink" aria-hidden />
          <span className="font-body text-sm font-semibold text-warning-ink">Falta confirmar la torta del día</span>
          <ChevronRight size={16} className="ml-auto shrink-0 text-warning-ink" aria-hidden />
        </Link>
      )}
    </div>
  );
}
