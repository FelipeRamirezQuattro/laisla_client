import { Plus } from 'lucide-react';
import { FormEvent, useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { tablesApi } from '../../api/tables';
import { CafeTable, TableZoneRecord } from '../../types';
import { useToast } from '../../hooks/useToast';
import { useConfirm } from '../../hooks/useConfirm';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { TableStatusBadge } from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/Spinner';
import { todayLocal } from '../../utils/formatDate';
import { SortableCard, SortableGrid } from '../../components/tables/SortableTables';
import { moveTable } from '../../utils/tableOrder';

const schema = z.object({
  name: z.string().min(1, 'Nombre requerido'),
  capacity: z.coerce.number().min(1, 'Mínimo 1 persona'),
  zone: z.string().min(1, 'Zona requerida'),
});

type FormData = z.infer<typeof schema>;

const statusBorder: Record<string, string> = {
  available: 'border-l-4 border-l-success',
  occupied:  'border-l-4 border-l-error',
  reserved:  'border-l-4 border-l-warning',
};

const timeOptions = Array.from({ length: 13 }, (_, index) => {
  const hour = 8 + index;
  const value = `${String(hour).padStart(2, '0')}:00`;
  const hour12 = hour > 12 ? hour - 12 : hour;
  const suffix = hour >= 12 ? 'p.m.' : 'a.m.';
  return { value, label: `${hour12}:00 ${suffix}` };
});

export function TablesPage() {
  const [tables, setTables] = useState<CafeTable[]>([]);
  const [zones, setZones] = useState<TableZoneRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [editing, setEditing] = useState<CafeTable | null>(null);
  const [editingZone, setEditingZone] = useState<TableZoneRecord | null>(null);
  const [zoneName, setZoneName] = useState('');
  const [zoneSaving, setZoneSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CafeTable | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [releasingId, setReleasingId] = useState('');
  const [releasingAll, setReleasingAll] = useState(false);
  const [releaseAllModalOpen, setReleaseAllModalOpen] = useState(false);
  const [zoneFilter, setZoneFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayLocal());
  const [selectedTime, setSelectedTime] = useState('13:00');
  const toast = useToast();
  const confirm = useConfirm();

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const fetchZones = useCallback(async () => {
    try {
      const res = await tablesApi.getZones();
      setZones(res.data);
    } catch {
      toast.error('Error al cargar zonas');
    }
  }, []);

  const fetchTables = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { date: selectedDate, timeSlot: selectedTime };
      if (zoneFilter) params.zone = zoneFilter;
      const res = await tablesApi.getAll(params);
      setTables(res.data);
    } catch {
      toast.error('Error al cargar mesas');
    } finally {
      setLoading(false);
    }
  }, [zoneFilter, selectedDate, selectedTime]);

  useEffect(() => { fetchZones(); }, [fetchZones]);
  useEffect(() => { fetchTables(); }, [fetchTables]);

  const zoneOptions = zones.map((zone) => ({ value: zone.value, label: zone.label }));
  const uncategorizedTableZones = Array.from(
    new Map(
      tables
        .filter((table) => !zones.some((zone) => zone.value === table.zone))
        .map((table) => [
          table.zone,
          {
            _id: table.zone,
            value: table.zone,
            label: table.zone,
            orden: 999,
            createdAt: table.createdAt,
          },
        ])
    ).values()
  );
  const displayZones = [
    ...zones,
    ...uncategorizedTableZones,
  ];

  const openCreate = () => {
    setEditing(null);
    reset({ name: '', capacity: 2, zone: zones[0]?.value || '' });
    setModalOpen(true);
  };

  const openEdit = (t: CafeTable) => {
    setEditing(t);
    reset({ name: t.name, capacity: t.capacity, zone: t.zone });
    setModalOpen(true);
  };

  const openZoneManager = () => {
    setEditingZone(null);
    setZoneName('');
    setZoneModalOpen(true);
  };

  const editZone = (zone: TableZoneRecord) => {
    setEditingZone(zone);
    setZoneName(zone.label);
  };

  const onSubmit = async (data: FormData) => {
    try {
      if (editing) {
        await tablesApi.update(editing._id, data);
        toast.success('Mesa actualizada');
      } else {
        await tablesApi.create(data);
        toast.success('Mesa creada');
      }
      setModalOpen(false);
      fetchTables();
    } catch {
      toast.error('Error al guardar mesa');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await tablesApi.delete(deleteTarget._id);
      toast.success('Mesa eliminada');
      setDeleteTarget(null);
      fetchTables();
    } catch {
      toast.error('Error al eliminar');
    } finally {
      setDeleting(false);
    }
  };

  const releaseTable = async (table: CafeTable) => {
    setReleasingId(table._id);
    try {
      await tablesApi.release(table._id);
      toast.success(`Mesa ${table.name} liberada`);
      fetchTables();
    } catch {
      toast.error('Error al liberar mesa');
    } finally {
      setReleasingId('');
    }
  };

  const releaseAllTables = async () => {
    setReleasingAll(true);
    try {
      await tablesApi.releaseAll();
      toast.success('Mesas liberadas');
      setReleaseAllModalOpen(false);
      fetchTables();
    } catch {
      toast.error('Error al liberar mesas');
    } finally {
      setReleasingAll(false);
    }
  };

  // Se ve el cambio al soltar; si no se pudo guardar, se recarga el orden real.
  const reorder = async (activeId: string, overId?: string) => {
    const moved = moveTable(tables, activeId, overId);
    if (!moved) return;
    setTables(moved.tables);
    try {
      await tablesApi.reorder(moved.zoneIds);
    } catch {
      toast.error('Error al guardar el orden de las mesas');
      fetchTables();
    }
  };

  const saveZone = async (event: FormEvent) => {
    event.preventDefault();
    const label = zoneName.trim();
    if (!label) return;
    setZoneSaving(true);
    try {
      const res = editingZone
        ? await tablesApi.updateZone(editingZone._id, { label })
        : await tablesApi.createZone({ label });

      setZoneName('');
      setEditingZone(null);
      setZoneFilter((current) => current === editingZone?.value ? res.data.value : current);
      await Promise.all([fetchZones(), fetchTables()]);
      toast.success(editingZone ? 'Zona actualizada' : 'Zona creada');
    } catch {
      toast.error(editingZone ? 'Error al actualizar zona' : 'Error al crear zona');
    } finally {
      setZoneSaving(false);
    }
  };

  const deleteZone = async (zone: TableZoneRecord) => {
    const tableCount = grouped[zone.value]?.length || 0;
    if (tableCount > 0) {
      toast.error('Mueve o elimina las mesas de esta zona antes de eliminarla');
      return;
    }
    if (!(await confirm(`¿Eliminar la zona "${zone.label}"?`))) return;

    setZoneSaving(true);
    try {
      await tablesApi.deleteZone(zone._id);
      if (editingZone?._id === zone._id) {
        setEditingZone(null);
        setZoneName('');
      }
      if (zoneFilter === zone.value) setZoneFilter('');
      await fetchZones();
      toast.success('Zona eliminada');
    } catch {
      toast.error('Error al eliminar zona');
    } finally {
      setZoneSaving(false);
    }
  };

  const normalizedSearch = search.trim().toLowerCase();
  const filteredTables = tables.filter((table) => {
    if (!normalizedSearch) return true;
    return [
      table.name,
      table.zone,
      table.status,
      `${table.capacity}`,
      zones.find((zone) => zone.value === table.zone)?.label,
    ].some((value) => String(value || '').toLowerCase().includes(normalizedSearch));
  });

  const grouped = displayZones.reduce<Record<string, CafeTable[]>>((acc, z) => {
    acc[z.value] = filteredTables.filter((t) => t.zone === z.value);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="font-body text-2xl font-bold text-island-dark">Mesas</h1>
          <p className="text-island-dark/70 font-body text-sm">{filteredTables.length} mesas en total</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={openZoneManager}>
            Zonas
          </Button>
          <Button variant="secondary" onClick={() => setReleaseAllModalOpen(true)} loading={releasingAll}>
            Liberar todas
          </Button>
          <Button onClick={openCreate} icon={<Plus size={15} />}>Nueva mesa</Button>
        </div>
      </div>

      <div className="card grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_14rem_14rem_12rem]">
        <Input
          placeholder="Buscar por mesa, zona, estado o capacidad..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          options={[{ value: '', label: 'Todas las zonas' }, ...zoneOptions]}
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
        />
        <Input
          label="Fecha de disponibilidad"
          type="date"
          value={selectedDate}
          onChange={(event) => setSelectedDate(event.target.value)}
        />
        <Select
          label="Hora de disponibilidad"
          options={timeOptions}
          value={selectedTime}
          onChange={(event) => setSelectedTime(event.target.value)}
        />
      </div>

      <p className="text-sm text-island-dark/70 font-body">
        El estado reservado corresponde a las reservaciones asignadas para la fecha y hora elegidas.
        {' '}Arrastra desde el asa para ordenar las mesas de cada zona; así se verán al tomar pedidos.
      </p>

      {loading ? <PageLoader /> : (
        <div className="space-y-6">
          {displayZones.map((zone) => {
            const zoneTables = grouped[zone.value] || [];
            if (zoneFilter && zoneFilter !== zone.value) return null;
            return (
              <div key={zone.value}>
                <h2 className="font-body text-lg font-semibold text-island-dark mb-3">{zone.label}</h2>
                <SortableGrid
                  ids={zoneTables.map((table) => table._id)}
                  onMove={reorder}
                  className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
                >
                  {zoneTables.map((table) => (
                    <SortableCard
                      key={table._id}
                      id={table._id}
                      name={table.name}
                      // Con una búsqueda activa solo se ve parte de la zona.
                      disabled={!!normalizedSearch}
                      className={`bg-white border border-island-blue/20 rounded-xl p-4 ${statusBorder[table.status]} hover:shadow-sm`}
                      header={(
                        <>
                          <span className="min-w-0 flex-1 truncate font-body font-semibold text-island-dark text-sm">{table.name}</span>
                          <span className="shrink-0 text-xs text-island-dark/70">{table.capacity}p</span>
                        </>
                      )}
                    >
                      <div>
                        <TableStatusBadge status={table.status} />
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="w-full px-2"
                          onClick={() => openEdit(table)}
                        >
                          Editar
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="w-full px-2"
                          loading={releasingId === table._id}
                          onClick={() => releaseTable(table)}
                        >
                          Liberar
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          className="w-full px-2"
                          onClick={() => setDeleteTarget(table)}
                        >
                          Eliminar
                        </Button>
                      </div>
                    </SortableCard>
                  ))}
                  {zoneTables.length === 0 && (
                    <div className="border border-dashed border-island-blue/20 rounded-xl p-4 bg-white flex items-center justify-center">
                      <span className="text-xs text-island-dark/70 font-body">Sin mesas</span>
                    </div>
                  )}
                </SortableGrid>
              </div>
            );
          })}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar mesa' : 'Nueva mesa'}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Nombre / Número" error={errors.name?.message} {...register('name')} />
          <Input label="Capacidad (personas)" type="number" error={errors.capacity?.message} {...register('capacity')} />
          <Select
            label="Zona"
            options={zoneOptions}
            error={errors.zone?.message}
            {...register('zone')}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit" loading={isSubmitting}>{editing ? 'Actualizar' : 'Crear'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={zoneModalOpen}
        onClose={() => {
          if (!zoneSaving) setZoneModalOpen(false);
        }}
        title="Zonas de mesas"
      >
        <div className="space-y-5">
          <div className="space-y-2">
            {zones.map((zone) => (
              <div key={zone._id} className="flex items-center justify-between rounded-lg border border-island-blue/20 px-3 py-2">
                <div>
                  <p className="font-body text-sm font-semibold text-island-dark">{zone.label}</p>
                  <p className="font-body text-xs text-island-dark/70">{grouped[zone.value]?.length || 0} mesas</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => editZone(zone)}>
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => deleteZone(zone)}
                    disabled={zoneSaving || (grouped[zone.value]?.length || 0) > 0}
                    title={(grouped[zone.value]?.length || 0) > 0 ? 'Primero mueve o elimina las mesas de esta zona' : undefined}
                  >
                    Eliminar
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={saveZone} className="space-y-4 border-t border-island-blue/20 pt-4">
            <Input
              label={editingZone ? 'Editar zona' : 'Nueva zona'}
              value={zoneName}
              onChange={(event) => setZoneName(event.target.value)}
              placeholder="Ej: Terraza interna"
              autoFocus
            />
            <p className="text-xs font-body text-island-dark/70">
              Si editas una zona, las mesas asociadas se moverán automáticamente al nuevo nombre.
            </p>
            <div className="flex justify-end gap-3">
              {editingZone && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setEditingZone(null);
                    setZoneName('');
                  }}
                  disabled={zoneSaving}
                >
                  Nueva zona
                </Button>
              )}
              <Button type="submit" loading={zoneSaving} disabled={!zoneName.trim()}>
                {editingZone ? 'Actualizar' : 'Crear'}
              </Button>
            </div>
          </form>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title="Eliminar mesa"
        size="sm"
      >
        <div className="space-y-5">
          <p className="font-body text-sm leading-6 text-island-dark/70">
            ¿Quieres eliminar la mesa{' '}
            <span className="font-semibold text-island-dark">{deleteTarget?.name}</span>?
            Esta acción no se puede deshacer.
          </p>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deleting}
              onClick={handleDelete}
            >
              Eliminar
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={releaseAllModalOpen}
        onClose={() => {
          if (!releasingAll) setReleaseAllModalOpen(false);
        }}
        title="Liberar todas las mesas"
        size="sm"
      >
        <div className="space-y-5">
          <div className="rounded-lg border border-warning bg-warning-tint p-4 font-body">
            <p className="font-semibold text-warning-ink">Esta acción liberará todas las mesas.</p>
            <p className="mt-2 text-sm leading-6 text-island-dark/70">
              Los pedidos activos asociados no se eliminarán. Pasarán a quedar como
              <span className="font-semibold text-island-dark"> Sin mesa / Mostrador</span>.
            </p>
          </div>
          <div className="flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setReleaseAllModalOpen(false)}
              disabled={releasingAll}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              loading={releasingAll}
              onClick={releaseAllTables}
            >
              Liberar todas
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
