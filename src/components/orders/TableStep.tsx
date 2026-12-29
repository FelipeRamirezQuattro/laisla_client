import { Check } from 'lucide-react';
import { CafeTable, Order, TableZoneRecord } from '../../types';
import { TableStatusBadge } from '../ui/Badge';

const tableBorder: Record<CafeTable['status'], string> = {
  available: 'border-l-success',
  occupied: 'border-l-error',
  reserved: 'border-l-warning',
};

interface TableSelectorProps {
  tableOptions: CafeTable[];
  zones: TableZoneRecord[];
  selectedTableId: string;
  editingOrder?: Order;
  walkInId: string;
  tableIdOf: (table?: string | CafeTable | null) => string;
  onSelect: (tableId: string) => void;
  onEdit: (table: CafeTable) => void;
}

export function TableSelector({ tableOptions, zones, selectedTableId, editingOrder, walkInId, tableIdOf, onSelect, onEdit }: TableSelectorProps) {
  const walkIn = tableOptions.filter((table) => table._id === walkInId);
  const realTables = tableOptions.filter((table) => table._id !== walkInId);
  const knownValues = new Set(zones.map((zone) => zone.value));
  const groups = [
    { key: walkInId, label: 'Sin mesa', tables: walkIn },
    ...zones.map((zone) => ({ key: zone.value, label: zone.label, tables: realTables.filter((table) => table.zone === zone.value) })),
    ...Array.from(new Set(realTables.filter((table) => !knownValues.has(table.zone)).map((table) => table.zone))).map((zone) => ({
      key: zone,
      label: zone,
      tables: realTables.filter((table) => table.zone === zone),
    })),
  ].filter((group) => group.tables.length > 0);

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.key}>
          <h3 className="font-body text-base font-semibold text-island-dark mb-3">{group.label}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {group.tables.map((table) => {
              const isEditingCurrentTable = !!editingOrder && table._id === tableIdOf(editingOrder.tableId);
              const disabled = table._id !== walkInId && (table.status === 'occupied' || !!table.currentOrderId) && !isEditingCurrentTable;
              const selected = selectedTableId === table._id;
              if (disabled) {
                return (
                  <div
                    key={table._id}
                    role="group"
                    aria-label={`${table.name} ocupada`}
                    className="bg-error-tint border border-error border-l-4 rounded-xl p-4 text-left"
                  >
                    <span className="font-body font-semibold text-error-ink">{table.name}</span>
                    <p className="text-xs text-island-dark/70 font-body mt-1">{table.capacity} personas</p>
                    <div className="mt-3"><TableStatusBadge status="occupied" /></div>
                    {table.currentOrderId && (
                      <button
                        type="button"
                        aria-label={`Editar pedido de ${table.name}`}
                        onClick={() => onEdit(table)}
                        className="mt-3 min-h-9 w-full rounded-lg border border-error bg-white px-2 text-sm font-body text-error-ink hover:bg-gray-100"
                      >
                        Editar pedido
                      </button>
                    )}
                  </div>
                );
              }
              return (
                <button
                  key={table._id}
                  type="button"
                  onClick={() => onSelect(table._id)}
                  className={`bg-white border border-island-blue/20 border-l-4 ${tableBorder[table.status]} rounded-xl p-4 text-left transition-all ${
                    selected ? 'ring-2 ring-island-blue shadow-sm' : 'hover:border-island-blue/40 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-body font-semibold text-island-dark">{table.name}</span>
                    {selected && <Check size={16} className="text-island-blue" />}
                  </div>
                  <p className="text-xs text-island-dark/70 font-body mt-1">
                    {table._id === walkInId ? 'Cliente sin mesa' : `${table.capacity} personas`}
                  </p>
                  <div className="mt-3"><TableStatusBadge status={table.status} /></div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

interface TableSummaryProps {
  table?: CafeTable;
  onChange: () => void;
}

export function TableSummary({ table, onChange }: TableSummaryProps) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-island-blue/20 bg-white px-4 py-3">
      <div>
        <p className="text-xs text-island-dark/70 font-body">Mesa</p>
        <p className="font-body font-semibold text-island-dark">{table?.name ?? 'Sin mesa'}</p>
      </div>
      <button type="button" onClick={onChange} className="text-sm font-body text-island-blue hover:underline">
        Cambiar
      </button>
    </div>
  );
}
