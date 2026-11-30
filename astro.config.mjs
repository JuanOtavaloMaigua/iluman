import { defineConfig } from 'astro/config';

// Subdominio sugerido. Si prefieres otro, cámbialo aquí y en wrangler.jsonc.
export default defineConfig({
  site: 'https://iluman.juanotavalo.dev',
  output: 'static',
  trailingSlash: 'ignore',
});
