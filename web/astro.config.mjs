// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

const sesion = (n, label) => ({
  label: `Sesión ${n} · ${label}`,
  collapsed: true,
  items: [{ autogenerate: { directory: `s${n}` } }],
});

export default defineConfig({
  integrations: [
    starlight({
      title: 'AcademIA · Backend',
      defaultLocale: 'root',
      locales: { root: { label: 'Español', lang: 'es' } },
      customCss: [
        '@fontsource/archivo/400.css',
        '@fontsource/archivo/700.css',
        '@fontsource/big-shoulders-display/800',
        '@fontsource/space-mono/400',
        './src/styles/blueprint.css',
      ],
      lastUpdated: false,
      // el botón de copiar de los bloques de terminal NO quita los comentarios (avisos como "terminal 2" o "en .env.example")
      expressiveCode: { frames: { removeCommentsWhenCopyingTerminalFrames: false } },
      pagination: true,
      sidebar: [
        { label: 'Cómo empezar', slug: 'como-empezar' },
        { label: 'Chuleta de comandos', slug: 'comandos' },
        sesion(1, 'ORM y Prisma'),
        sesion(2, 'Relaciones y transacciones'),
        sesion(3, 'APIs REST'),
        sesion(4, 'Autenticación y autorización'),
        sesion(5, 'OWASP y hardening'),
        sesion(6, 'Testing backend'),
      ],
    }),
  ],
});
