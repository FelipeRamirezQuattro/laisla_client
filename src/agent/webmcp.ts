// Herramientas WebMCP de solo lectura para agentes que usan el navegador.
import { publicApi } from '../api/public';
import { publicMenuApi } from '../api/publicMenu';
import business from '../config/business.json';

type ModelContext = { registerTool: (tool: object) => void };

const tool = (name: string, description: string, read: () => Promise<unknown>) => ({
  name,
  description,
  inputSchema: { type: 'object', properties: {} },
  annotations: { readOnlyHint: true },
  execute: async () => ({ content: [{ type: 'text', text: JSON.stringify(await read()) }] }),
});

export function registerWebMcpTools() {
  const context = (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
  if (!context) return;

  const tools = [
    tool('get_menu', 'Carta de La Isla Café Picnic con precios en pesos colombianos.', async () =>
      (await publicMenuApi.get()).data.recipes.map((recipe) => ({
        name: recipe.name,
        category: recipe.category,
        prices: recipe.variants.map((v) => ({ size: v.size, priceCOP: v.finalPrice ?? v.salePrice })),
      })),
    ),
    tool('get_events', 'Próximos eventos de La Isla Café Picnic.', async () =>
      (await publicApi.getEvents()).data.map((event) => ({
        title: event.title,
        date: event.date,
        time: event.time,
        priceCOP: event.pricePerPerson,
        url: `${business.origin}/reservar/eventos/${event._id}`,
      })),
    ),
    tool('get_business_info', 'Dirección, horario y contacto de La Isla Café Picnic.', async () => business),
  ];

  tools.forEach((definition) => {
    try {
      context.registerTool(definition);
    } catch (error) {
      // La especificación aún cambia: un fallo aquí no debe afectar la página.
      console.warn('WebMCP:', error);
    }
  });
}
