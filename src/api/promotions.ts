import api from './axios';
import type { DailyPickChoice, Promotion, PromotionInput } from '../types';

/** Pedido abierto que impide cambiar una promoción (respuesta 409). */
export interface BlockingOrder {
  _id: string;
  tableName: string;
  createdAt: string;
}

const BASE = '/admin/promotions';

export const promotionsApi = {
  getAll: () => api.get<Promotion[]>(BASE),
  create: (data: PromotionInput) => api.post<Promotion>(BASE, data),
  update: (id: string, data: PromotionInput) => api.put<Promotion>(`${BASE}/${id}`, data),
  setActive: (id: string, active: boolean) => api.patch<Promotion>(`${BASE}/${id}/active`, { active }),
  remove: (id: string) => api.delete(`${BASE}/${id}`),
  pendingDaily: () => api.get<Array<Pick<Promotion, '_id' | 'name'>>>(`${BASE}/pending-daily`),
  dailySuggestion: (id: string) => api.get<DailyPickChoice>(`${BASE}/${id}/daily-suggestion`),
  setDailyPick: (id: string, pick: DailyPickChoice) => api.put<Promotion>(`${BASE}/${id}/daily-pick`, pick),
};
