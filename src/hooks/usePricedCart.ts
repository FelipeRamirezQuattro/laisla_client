import { useEffect, useState } from 'react';
import { ordersApi } from '../api/orders';
import type { OrderItem, PreviewResult } from '../types';

const DELAY_MS = 250;

/**
 * Vista previa del precio del carrito con promociones. `priced` solo trae el precio
 * de las líneas actuales: mientras llega la respuesta es null y `pricing` es true.
 */
export function usePricedCart(cart: OrderItem[], orderId: string, excludedIds: string[]) {
  // La petición serializada: cambia solo si cambia el contenido, no la referencia de los arreglos.
  const request = cart.length > 0
    ? JSON.stringify({ orderId: orderId || undefined, items: cart, excludedPromotionIds: excludedIds })
    : '';
  const [response, setResponse] = useState<{ request: string; priced: PreviewResult | null }>({ request: '', priced: null });

  useEffect(() => {
    if (!request) return;
    let stale = false;
    const answer = (priced: PreviewResult | null) => {
      if (!stale) setResponse({ request, priced });
    };
    const timer = setTimeout(() => {
      ordersApi.preview(JSON.parse(request)).then(({ data }) => answer(data), () => answer(null));
    }, DELAY_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [request]);

  const current = request !== '' && response.request === request;
  return {
    priced: current ? response.priced : null,
    pricing: request !== '' && !current,
    failed: current && response.priced === null,
  };
}
