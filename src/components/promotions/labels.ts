import type { DailyPickChoice, Recipe } from '../../types';

export const recipeName = (recipes: Recipe[], recipeId: string) =>
  recipes.find((recipe) => recipe._id === recipeId)?.name ?? 'Receta no disponible';

export const sizeLabel = (size: string) => (size === 'UND' ? 'Unidad' : size.replace('OZ', ' oz'));

export const optionLabel = (recipes: Recipe[], { recipeId, variantSize }: DailyPickChoice) => {
  const name = recipeName(recipes, recipeId);
  return variantSize && variantSize !== 'UND' ? `${name} (${sizeLabel(variantSize)})` : name;
};

/** Mensaje que envía el servidor o, si no hay, el que se indique. */
export const errorMessage = (error: unknown, fallback: string): string =>
  (error as { response?: { data?: { error?: string } } })?.response?.data?.error ?? fallback;
