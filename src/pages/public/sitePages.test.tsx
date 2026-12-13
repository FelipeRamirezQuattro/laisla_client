import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../../App';
import { AboutPage } from './AboutPage';
import { ContactPage } from './ContactPage';
import { TermsPage } from './TermsPage';
import { PrivacyPage } from './PrivacyPage';
import { HomeFooter } from './home/HomeFooter';
import { socialLinks } from '../../utils/siteInfo';

const show = (ui: JSX.Element) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('páginas informativas', () => {
  it.each([AboutPage, ContactPage, TermsPage, PrivacyPage])('%o tiene un solo h1', (Page) => {
    const { container } = show(<Page />);
    expect(container.querySelectorAll('h1')).toHaveLength(1);
  });

  it('contacto enlaza correo y teléfono', () => {
    const { container } = show(<ContactPage />);
    expect(container.querySelector('a[href="mailto:hola@laislacafepicnic.com"]')).toBeTruthy();
    expect(container.querySelector('a[href="tel:+573118638163"]')).toBeTruthy();
  });

  it('el pie enlaza las cuatro páginas', () => {
    const { container } = show(<HomeFooter />);
    for (const path of ['/nosotros', '/contacto', '/terminos', '/privacidad']) {
      expect(container.querySelector(`a[href="${path}"]`)).toBeTruthy();
    }
  });

  it('los perfiles sociales no llevan parámetros de rastreo', () => {
    expect(Object.values(socialLinks).every((url) => !url.includes('?'))).toBe(true);
  });

  it('una ruta desconocida muestra página no encontrada', () => {
    window.history.pushState({}, '', '/no-existe');
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Página no encontrada' })).toBeTruthy();
    window.history.pushState({}, '', '/');
  });
});
