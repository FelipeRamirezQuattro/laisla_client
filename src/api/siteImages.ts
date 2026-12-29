import api from './axios';

export const imageSrc = (id: string) => `${api.defaults.baseURL}/public/images/${id}`;

const postImage = (url: string, blob: Blob) =>
  api.post<{ _id: string }>(url, blob, { headers: { 'Content-Type': blob.type } });

export const uploadEventImage = (blob: Blob) => postImage('/admin/images', blob);

export const menuImagesApi = {
  get: () => api.get<{ images: { _id: string }[] }>('/admin/menu-images'),
  upload: (blob: Blob) => postImage('/admin/menu-images', blob),
  reorder: (ids: string[]) => api.put('/admin/menu-images/order', { ids }),
  remove: (id: string) => api.delete(`/admin/menu-images/${id}`),
};
