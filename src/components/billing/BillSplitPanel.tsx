import { Minus, Plus, X } from 'lucide-react';
import type { PaymentMethod } from '../../types';
import {
  addPerson, equalShares, peopleShares, removePerson, setPartCount,
  SplitLine, SplitPayer, SplitState, toggleUnit,
} from '../../utils/billSplit';
import { formatCOP } from '../../utils/formatCurrency';
import { paymentOptions } from '../../utils/payments';
import { Button } from '../ui/Button';

interface Props {
  lines: SplitLine[];
  total: number;
  value: SplitState;
  onChange: (next: SplitState) => void;
  /** Método de pago y "Pagó": solo tienen sentido al cobrar. */
  showPayment: boolean;
}

const chip = (active: boolean) =>
  `min-h-9 rounded-lg border px-3 font-body text-sm transition-colors ${
    active ? 'border-island-dark bg-island-dark text-white' : 'border-island-blue/20 bg-white text-island-dark hover:bg-gray-100'
  }`;

function PaymentFields({ payer, share, onChange }: { payer: SplitPayer; share: number; onChange: (patch: Partial<SplitPayer>) => void }) {
  return (
    <div className="flex items-center gap-3">
      <select
        aria-label="Método de pago"
        className="input-base flex-1 appearance-none bg-white"
        value={payer.method}
        onChange={(event) => onChange({ method: event.target.value as PaymentMethod })}
      >
        {paymentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <label className="flex min-h-9 items-center gap-2 font-body text-sm text-island-dark">
        <input type="checkbox" className="h-4 w-4" checked={payer.paidAmount === share} onChange={(event) => onChange({ paidAmount: event.target.checked ? share : undefined })} />
        Pagó
      </label>
    </div>
  );
}

export function BillSplitPanel({ lines, total, value, onChange, showPayment }: Props) {
  const equal = equalShares(total, value.equalParts.length);
  const { amounts, unassigned } = peopleShares(value, lines);
  const personLabel = (name: string, index: number) => name.trim() || `Persona ${index + 1}`;

  const patchPart = (index: number, patch: Partial<SplitPayer>) =>
    onChange({ ...value, equalParts: value.equalParts.map((part, i) => (i === index ? { ...part, ...patch } : part)) });
  const patchPerson = (id: string, patch: Partial<SplitState['people'][number]>) =>
    onChange({ ...value, people: value.people.map((person) => (person.id === id ? { ...person, ...patch } : person)) });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {([['equal', 'Partes iguales'], ['people', 'Por persona']] as const).map(([mode, label]) => (
          <button key={mode} type="button" aria-pressed={value.mode === mode} className={chip(value.mode === mode)} onClick={() => onChange({ ...value, mode })}>
            {label}
          </button>
        ))}
      </div>

      {value.mode === 'equal' ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <span className="font-body text-sm font-medium text-island-dark">Número de personas</span>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Menos personas" className={chip(false)} onClick={() => onChange(setPartCount(value, value.equalParts.length - 1))}>
                <Minus size={14} />
              </button>
              <span className="w-8 text-center font-body font-semibold text-island-dark">{value.equalParts.length}</span>
              <button type="button" aria-label="Más personas" className={chip(false)} onClick={() => onChange(setPartCount(value, value.equalParts.length + 1))}>
                <Plus size={14} />
              </button>
            </div>
          </div>
          {value.equalParts.map((part, index) => (
            <div key={index} className="space-y-2 rounded-lg bg-gray-100 p-3">
              <div className="flex justify-between font-body text-sm text-island-dark">
                <span>Parte {index + 1}</span>
                <strong data-share>{formatCOP(equal[index])}</strong>
              </div>
              {showPayment && <PaymentFields payer={part} share={equal[index]} onChange={(patch) => patchPart(index, patch)} />}
            </div>
          ))}
        </>
      ) : (
        <>
          {value.people.map((person, index) => (
            <div key={person.id} className="space-y-2 rounded-lg bg-gray-100 p-3">
              <div className="flex items-center gap-2">
                <input
                  aria-label={`Nombre de la persona ${index + 1}`}
                  className="input-base min-w-0 flex-1"
                  placeholder={`Persona ${index + 1}`}
                  value={person.name}
                  maxLength={40}
                  onChange={(event) => patchPerson(person.id, { name: event.target.value })}
                />
                <strong data-share className="font-body text-sm text-island-dark">{formatCOP(amounts[person.id])}</strong>
                <button
                  type="button"
                  aria-label={`Quitar ${personLabel(person.name, index)}`}
                  className="p-2 text-island-dark/60 hover:text-island-dark"
                  onClick={() => onChange(removePerson(value, person.id))}
                >
                  <X size={16} />
                </button>
              </div>
              {showPayment && <PaymentFields payer={person} share={amounts[person.id]} onChange={(patch) => patchPerson(person.id, patch)} />}
            </div>
          ))}
          <Button type="button" variant="secondary" onClick={() => onChange(addPerson(value))}>
            <Plus size={14} /> Agregar persona
          </Button>

          {value.people.length > 0 && lines.map((line) =>
            Array.from({ length: line.quantity }, (_, unit) => {
              const label = line.quantity > 1 ? `${line.name} (${unit + 1} de ${line.quantity})` : line.name;
              const assigned = value.units[line.key]?.[unit] ?? [];
              return (
                <div key={`${line.key}-${unit}`} role="group" aria-label={label} className="border-t border-island-blue/20 pt-3">
                  <div className="flex justify-between gap-3 font-body text-sm text-island-dark">
                    <span>{label}</span>
                    <span>{formatCOP(line.amount / line.quantity)}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {value.people.map((person, index) => (
                      <button
                        key={person.id}
                        type="button"
                        aria-pressed={assigned.includes(person.id)}
                        className={chip(assigned.includes(person.id))}
                        onClick={() => onChange(toggleUnit(value, line.key, unit, person.id))}
                      >
                        {personLabel(person.name, index)}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })
          )}
          {unassigned > 0 && (
            <p className="rounded-lg border border-warning bg-warning-tint p-3 font-body text-sm text-warning-ink">
              Sin asignar: {formatCOP(unassigned)}
            </p>
          )}
        </>
      )}
    </div>
  );
}
