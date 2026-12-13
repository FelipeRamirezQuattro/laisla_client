import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerWebMcpTools } from './webmcp';
import { publicApi } from '../api/public';
import { publicMenuApi } from '../api/publicMenu';

type Tool = { name: string; description: string; inputSchema: object; execute: () => Promise<{ content: { text: string }[] }> };
const install = () => {
  const tools: Tool[] = [];
  Object.defineProperty(navigator, 'modelContext', { configurable: true, value: { registerTool: (t: Tool) => tools.push(t) } });
  registerWebMcpTools();
  return tools;
};
const read = async (tool: Tool) => JSON.parse((await tool.execute()).content[0].text);

afterEach(() => { delete (navigator as unknown as Record<string, unknown>).modelContext; });

describe('herramientas WebMCP', () => {
  it('no falla si el navegador no las soporta', () => expect(() => registerWebMcpTools()).not.toThrow());

  it('registra tres herramientas de consulta', () => {
    const tools = install();
    expect(tools.map((t) => t.name)).toEqual(['get_menu', 'get_events', 'get_business_info']);
    tools.forEach((t) => {
      expect(t.description).toBeTruthy();
      expect(t.inputSchema).toEqual({ type: 'object', properties: {} });
    });
  });

  it('entrega la carta solo con datos públicos de precio', async () => {
    vi.spyOn(publicMenuApi, 'get').mockResolvedValue({ data: { categories: [], recipes: [
      { name: 'Latte', category: 'cafe', totalCost: 999, variants: [{ size: 'Normal', salePrice: 8000, finalPrice: 9000, totalCost: 999 }] },
    ] } } as never);
    const menu = await read(install()[0]);
    expect(menu).toEqual([{ name: 'Latte', category: 'cafe', prices: [{ size: 'Normal', priceCOP: 9000 }] }]);
  });

  it('entrega los eventos sin datos de inscritos', async () => {
    vi.spyOn(publicApi, 'getEvents').mockResolvedValue({ data: [
      { _id: 'e1', title: 'Cata', date: '2027-01-08', time: '18:00', pricePerPerson: 0, registrations: [{ email: 'x@y.z' }] },
    ] } as never);
    const events = await read(install()[1]);
    expect(events).toEqual([{ title: 'Cata', date: '2027-01-08', time: '18:00', priceCOP: 0, url: 'https://laislacafepicnic.com/reservar/eventos/e1' }]);
  });

  it('entrega horario y contacto', async () => {
    const info = await read(install()[2]);
    expect(info.hours).toMatchObject({ opens: '14:00', closes: '21:00' });
    expect(info.phone).toBe('+573118638163');
  });
});
