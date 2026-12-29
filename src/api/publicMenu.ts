import api from './axios';

export type PublicMenu = {
  /** Ausente si la API todavía no conoce la carta en imágenes. */
  images?: { _id: string }[];
};

export const publicMenuApi = {
  get: () => api.get<PublicMenu>('/public/menu'),
};
