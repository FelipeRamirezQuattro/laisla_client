// Datos pedidos antes de montar React, para que el HTML pregenerado no se reemplace por un spinner.
import { publicApi } from './public';
import { publicMenuApi } from './publicMenu';
import type { Event, Recipe, RecipeCategoryOption } from '../types';

export const preloaded: {
  menu?: { recipes: Recipe[]; categories: RecipeCategoryOption[] };
  events?: Event[];
} = {};

export async function preloadFor(path: string): Promise<void> {
  const route = path.replace(/\/+$/, '');
  if (route === '/menu') preloaded.menu = (await publicMenuApi.get()).data;
  if (route === '/reservar/eventos') preloaded.events = (await publicApi.getEvents()).data;
}
