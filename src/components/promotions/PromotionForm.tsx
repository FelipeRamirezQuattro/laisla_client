import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { PromoGroup, Promotion, PromotionInput, Recipe } from '../../types';
import { formatCOP } from '../../utils/formatCurrency';
import { Button } from '../ui/Button';
import { Combobox } from '../ui/Combobox';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { recipeName, sizeLabel } from './labels';

type Option = PromoGroup['options'][number];
interface GroupState { quantity: string; options: Option[] }

const MIN_PRICE = 100;

const emptyGroup = (): GroupState => ({ quantity: '1', options: [] });

interface PromotionFormProps {
  promotion: Promotion | null;
  recipes: Recipe[];
  saving: boolean;
  onSubmit: (input: PromotionInput) => void;
  onCancel: () => void;
}

export function PromotionForm({ promotion, recipes, saving, onSubmit, onCancel }: PromotionFormProps) {
  const [name, setName] = useState(promotion?.name ?? '');
  const [kind, setKind] = useState<PromotionInput['kind']>(promotion?.kind ?? 'standard');
  const [startDate, setStartDate] = useState(promotion?.startDate ?? '');
  const [endDate, setEndDate] = useState(promotion?.endDate ?? '');
  const [groups, setGroups] = useState<GroupState[]>(
    promotion?.groups.map((g) => ({ quantity: String(g.quantity), options: g.options })) ?? [emptyGroup()]
  );
  const [benefitType, setBenefitType] = useState<PromotionInput['benefit']['type']>(
    promotion?.benefit.type ?? 'fixed_price'
  );
  const [benefitValue, setBenefitValue] = useState(promotion ? String(promotion.benefit.value) : '');

  const [priceError, setPriceError] = useState('');

  const percent = benefitType === 'percent';
  const daily = kind === 'daily';
  // La torta del día usa un solo grupo de cantidad 1.
  const visibleGroups = daily ? groups.slice(0, 1) : groups;

  const setGroup = (index: number, patch: Partial<GroupState>) =>
    setGroups((current) => current.map((g, i) => (i === index ? { ...g, ...patch } : g)));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!percent && Number(benefitValue) < MIN_PRICE) {
      setPriceError(`El precio final debe ser de al menos ${formatCOP(MIN_PRICE)}.`);
      return;
    }
    onSubmit({
      name: name.trim(),
      kind,
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
      groups: visibleGroups.map((g) => ({ quantity: daily ? 1 : Number(g.quantity), options: g.options })),
      benefit: { type: benefitType, value: Number(benefitValue) },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input label="Nombre" value={name} onChange={(e) => setName(e.target.value)} required />
      <Select
        label="Tipo"
        value={kind}
        onChange={(e) => setKind(e.target.value as PromotionInput['kind'])}
        options={[
          { value: 'standard', label: 'Normal' },
          { value: 'daily', label: 'Torta del día' },
        ]}
      />
      <div className="grid sm:grid-cols-2 gap-4">
        <Input label="Desde (opcional)" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        <Input label="Hasta (opcional)" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
      </div>

      {visibleGroups.map((group, index) => (
        <fieldset key={index} className="rounded-lg border border-island-blue/20 p-3 space-y-3">
          <legend className="px-1 text-sm font-semibold text-island-dark font-body">
            {daily ? 'Tortas candidatas' : `Grupo ${index + 1}`}
          </legend>
          {!daily && (
            <Input
              id={`quantity-${index}`}
              label="Cantidad"
              type="number"
              min={1}
              max={20}
              required
              hint="Cuántas unidades de estos productos debe llevar la cuenta."
              value={group.quantity}
              onChange={(e) => setGroup(index, { quantity: e.target.value })}
            />
          )}
          {group.options.map((option, optionIndex) => {
            const recipe = recipes.find((r) => r._id === option.recipeId);
            const label = recipeName(recipes, option.recipeId);
            const sizes = [...new Set([
              ...(recipe?.variants.map((v) => v.size as string) ?? []),
              ...(option.variantSize ? [option.variantSize] : []),
            ])];
            return (
              <div key={`${option.recipeId}-${optionIndex}`} className="flex items-center gap-2">
                <span className="flex-1 text-sm text-island-dark font-body">{label}</span>
                <div className="w-36">
                  <Select
                    id={`size-${index}-${optionIndex}`}
                    aria-label={`Tamaño de ${label}`}
                    value={option.variantSize ?? ''}
                    onChange={(e) => setGroup(index, {
                      options: group.options.map((o, i) => (i !== optionIndex ? o
                        : { recipeId: o.recipeId, ...(e.target.value ? { variantSize: e.target.value } : {}) })),
                    })}
                    options={[
                      { value: '', label: 'Cualquiera' },
                      ...sizes.map((size) => ({ value: size, label: sizeLabel(size) })),
                    ]}
                  />
                </div>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  aria-label={`Quitar ${label}`}
                  onClick={() => setGroup(index, { options: group.options.filter((_, i) => i !== optionIndex) })}
                >
                  <Trash2 size={15} />
                </Button>
              </div>
            );
          })}
          <Combobox
            label="Agregar producto"
            placeholder="Buscar producto…"
            value=""
            options={recipes.map((r) => ({ value: r._id, label: r.name }))}
            onChange={(recipeId) => setGroup(index, { options: [...group.options, { recipeId }] })}
          />
          {!daily && groups.length > 1 && (
            <Button type="button" variant="danger" size="sm" onClick={() => setGroups(groups.filter((_, i) => i !== index))}>
              Quitar grupo
            </Button>
          )}
        </fieldset>
      ))}
      {!daily && (
        <div className="space-y-1">
          <Button type="button" variant="secondary" size="sm" icon={<Plus size={15} />} onClick={() => setGroups([...groups, emptyGroup()])}>
            Agregar grupo
          </Button>
          <p className="text-xs text-island-dark/70 font-body">Para combos, por ejemplo un café y una torta.</p>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4">
        <Select
          label="Beneficio"
          value={benefitType}
          onChange={(e) => {
            // 20 (%) no puede quedar como un precio de $20, ni al revés.
            setBenefitType(e.target.value as PromotionInput['benefit']['type']);
            setBenefitValue('');
            setPriceError('');
          }}
          options={[
            { value: 'fixed_price', label: 'Precio final del conjunto' },
            { value: 'percent', label: 'Porcentaje de descuento' },
          ]}
        />
        <Input
          id="benefit-value"
          label={percent ? 'Descuento (%)' : 'Precio final ($)'}
          // El precio va como texto: con type="number", "22.000" se leería como 22.
          {...(percent
            ? { type: 'number', min: 1, max: 100 }
            : { type: 'text', inputMode: 'numeric' as const })}
          required
          value={benefitValue}
          error={priceError}
          hint={!percent && benefitValue ? formatCOP(Number(benefitValue)) : undefined}
          onChange={(e) => {
            setBenefitValue(percent ? e.target.value : e.target.value.replace(/\D/g, ''));
            setPriceError('');
          }}
        />
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <Button variant="secondary" type="button" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" loading={saving}>{promotion ? 'Guardar' : 'Crear'}</Button>
      </div>
    </form>
  );
}
