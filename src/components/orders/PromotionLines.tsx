import type { AppliedPromotion } from '../../types';
import { formatCOP } from '../../utils/formatCurrency';

interface PromotionLinesProps {
  promotions: AppliedPromotion[];
  onRemove?: (promotionId: string) => void;
}

export function PromotionLines({ promotions, onRemove }: PromotionLinesProps) {
  return (
    <>
      {/* Una misma promoción puede venir dos veces si sus condiciones cambiaron: la clave lleva el índice. */}
      {promotions.map(({ promotionId, name, amount }, index) => (
        <div key={`${promotionId}-${index}`} className="flex justify-between gap-2 font-body text-success-ink">
          <span>
            <span>{/^promo/i.test(name) ? name : `Promo ${name}`}</span>
            {onRemove && (
              <button
                type="button"
                className="ml-2 text-xs text-island-dark/70 underline"
                aria-label={`Quitar promoción ${name}`}
                onClick={() => onRemove(promotionId)}
              >
                Quitar
              </button>
            )}
          </span>
          <span>-{formatCOP(amount)}</span>
        </div>
      ))}
    </>
  );
}
