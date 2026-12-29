import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerWebMcpTools } from '../agent/webmcp';
import { publicApi } from '../api/public';
import { publicMenuApi } from '../api/publicMenu';
import { HomePage } from '../pages/public/HomePage';
import { MenuPage } from '../pages/public/MenuPage';

const product = {
  _id: 'r1', name: 'Producto solo para facturar', category: 'cafe', description: '',
  variants: [{ size: 'Normal', salePrice: 8000 }],
};
const respond = (data: object) => vi.spyOn(publicMenuApi, 'get').mockResolvedValue({ data } as never);
// Incluye un producto a propósito: el sitio no debe dibujarlo aunque una API vieja lo envíe.
const withProducts = { recipes: [product], categories: [{ value: 'cafe', label: 'Café' }] };
const imagesMenu = { ...withProducts, images: [{ _id: 'a' }, { _id: 'b' }] };
const show = (node: JSX.Element) => render(<MemoryRouter>{node}</MemoryRouter>);

beforeEach(() => {
  vi.spyOn(publicApi, 'getEvents').mockResolvedValue({ data: [] } as never);
});

describe('carta en imágenes en el sitio público', () => {
  it('muestra solo las imágenes, en orden', async () => {
    respond(imagesMenu);
    show(<MenuPage />);
    const pages = await screen.findAllByRole('img', { name: /Carta, página/ });
    expect(pages.map((img) => img.getAttribute('alt'))).toEqual(['Carta, página 1', 'Carta, página 2']);
    expect(pages[0].getAttribute('src')).toContain('/public/images/a');
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.queryByText(product.name)).toBeNull();
  });

  it('sin imágenes avisa que está en preparación, sin listar productos', async () => {
    respond(withProducts);
    show(<MenuPage />);
    expect(await screen.findByRole('heading', { name: 'Carta en preparación' })).toBeTruthy();
    expect(screen.queryByText(product.name)).toBeNull();
  });

  it('el inicio enlaza a la carta sin pedir ni listar productos', async () => {
    const get = respond(withProducts);
    show(<HomePage />);
    await waitFor(() => expect(publicApi.getEvents).toHaveBeenCalled());
    expect(screen.getByRole('link', { name: /Ver la carta completa/ })).toBeTruthy();
    expect(screen.queryByText('Cargando la carta…')).toBeNull();
    expect(screen.queryByText(product.name)).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('los agentes reciben el enlace de la carta', async () => {
    const tools: { execute: () => Promise<{ content: { text: string }[] }> }[] = [];
    Object.defineProperty(navigator, 'modelContext', { configurable: true, value: { registerTool: (t: (typeof tools)[number]) => tools.push(t) } });
    registerWebMcpTools();
    const result = JSON.parse((await tools[0].execute()).content[0].text);
    delete (navigator as unknown as Record<string, unknown>).modelContext;
    expect(result).toEqual({ url: 'https://laislacafepicnic.com/menu' });
  });
});
