import { useEffect, useState } from 'react';
import { promotionsApi } from '../../api/promotions';
import { useToast } from '../../hooks/useToast';
import type { DailyPickChoice, Promotion, Recipe } from '../../types';
import { todayLocal } from '../../utils/formatDate';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { errorMessage, optionLabel } from './labels';

const toKey = ({ recipeId, variantSize }: DailyPickChoice) => `${recipeId}|${variantSize ?? ''}`;

interface DailyPickProps {
  promotion: Promotion;
  recipes: Recipe[];
  onSaved: (promotion: Promotion) => void;
}

export function DailyPick({ promotion, recipes, onSaved }: DailyPickProps) {
  const toast = useToast();
  // Solo se ofrecen candidatas que siguen en la carta (receta activa y a la venta).
  const options = (promotion.groups[0]?.options ?? []).filter((o) => recipes.some((r) => r._id === o.recipeId));
  const isOffered = (key: string) => options.some((o) => toKey(o) === key);
  const todayPick = promotion.dailyPick?.date === todayLocal() ? promotion.dailyPick : undefined;
  const confirmed = todayPick && isOffered(toKey(todayPick)) ? todayPick : undefined;
  const [selected, setSelected] = useState(confirmed ? toKey(confirmed) : '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Sin confirmar, se preselecciona la torta menos vendida que sugiere el servidor.
  useEffect(() => {
    if (confirmed || !options.length) return;
    let cancelled = false;
    promotionsApi
      .dailySuggestion(promotion._id)
      .then((res) => {
        if (cancelled) return;
        const suggestion = toKey(res.data);
        if (isOffered(suggestion)) setSelected((current) => current || suggestion);
        else setError('La torta sugerida ya no está disponible; elige una de la lista.');
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err, 'No se pudo sugerir una torta; elígela de la lista.'));
      });
    return () => { cancelled = true; };
  }, [promotion._id]);

  const confirmToday = async () => {
    const [recipeId, variantSize] = selected.split('|');
    setSaving(true);
    try {
      const res = await promotionsApi.setDailyPick(promotion._id, { recipeId, ...(variantSize ? { variantSize } : {}) });
      toast.success('Torta del día confirmada');
      onSaved(res.data);
    } catch (err) {
      toast.error(errorMessage(err, 'No se pudo confirmar la torta del día'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg bg-gray-100 p-3 space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1">
          <Select
            id={`daily-${promotion._id}`}
            label="Torta de hoy"
            placeholder="Elige la torta"
            options={options.map((option) => ({ value: toKey(option), label: optionLabel(recipes, option) }))}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          />
        </div>
        <Button size="sm" onClick={confirmToday} disabled={!selected} loading={saving}>Confirmar para hoy</Button>
      </div>
      <p className="text-xs text-island-dark/70 font-body">
        {confirmed
          ? `Confirmada para hoy: ${optionLabel(recipes, confirmed)}.`
          : todayPick
            ? 'La torta confirmada para hoy ya no está disponible; elige otra.'
            : 'Sin confirmar, hoy no hay torta del día. Se sugiere la menos vendida de los últimos 7 días.'}
      </p>
      {!options.length && (
        <p className="text-xs text-error-ink font-body">
          Ninguna de las tortas candidatas está disponible. Edita la promoción y elige otras.
        </p>
      )}
      {error && <p className="text-xs text-error-ink font-body">{error}</p>}
    </div>
  );
}
