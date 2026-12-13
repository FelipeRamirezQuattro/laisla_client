import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { publicMenuApi } from '../api/publicMenu';
import { publicApi } from '../api/public';
import { preloadFor } from '../api/preload';
import { MenuPage } from '../pages/public/MenuPage';
import { EventsListPage } from '../pages/public/EventsListPage';
import { PrivacyPage } from '../pages/public/PrivacyPage';

describe('un build normal no rompe el sitio', () => {
  it('public/.htaccess solo usa index.html', () => {
    const rules = readFileSync('public/.htaccess', 'utf8');
    expect(rules).toContain('RewriteRule . /index.html [L]');
    expect(rules).not.toContain('app.html');
  });
  it('las reglas para agentes viven aparte', () => {
    expect(readFileSync('scripts/agent/htaccess', 'utf8')).toContain('app.html');
  });
});

describe('sin parpadeo sobre el HTML pregenerado', () => {
  it('la carta precargada se muestra desde el primer render', async () => {
    vi.spyOn(publicMenuApi, 'get').mockResolvedValue({ data: { recipes: [], categories: [] } } as never);
    await preloadFor('/menu/');
    render(<MemoryRouter><MenuPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });
  it('los eventos precargados se muestran desde el primer render', async () => {
    vi.spyOn(publicApi, 'getEvents').mockResolvedValue({ data: [] } as never);
    await preloadFor('/reservar/eventos');
    render(<MemoryRouter><EventsListPage /></MemoryRouter>);
    expect(screen.getByText('No hay eventos por ahora')).toBeTruthy();
  });
});

describe('política de privacidad', () => {
  it('declara los datos y terceros que el código usa', () => {
    const text = render(<MemoryRouter><PrivacyPage /></MemoryRouter>).container.textContent!;
    for (const fact of ['rango de edad', 'número de personas', 'ocasión', 'compatibilidad', 'Google Fonts', 'inicio de sesión de Google', 'Amazon Web Services', 'envío de correos']) {
      expect(text).toContain(fact);
    }
  });
});
