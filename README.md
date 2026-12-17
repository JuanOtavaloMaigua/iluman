# Ilumán Transparente

Sitio ciudadano independiente con la información pública del GAD Parroquial Rural San Juan de Ilumán
(Otavalo, Imbabura): presupuesto, contratos en Compras Públicas, obras de otras instituciones, topes de
sueldos y cómo participar.

- **Stack:** Astro (sitio estático) + Cloudflare Workers (archivos estáticos).
- **Datos:** carpeta `data/`. `contratos.json` se actualiza solo cada semana desde la API de datos abiertos del SERCOP.
- **Dominio sugerido:** `iluman.juanotavalo.dev` (cámbialo en `astro.config.mjs` y `wrangler.jsonc`).

## Desarrollo

```bash
npm install
npm run dev               # http://localhost:4321
npm run actualizar-datos  # consulta el SERCOP y actualiza data/contratos.json
npm run build
```

## Publicar en Cloudflare

Opción A, desde tu máquina:

```bash
npx wrangler login
npm run deploy
```

Opción B, automática con GitHub Actions (recomendada): en el repositorio, *Settings → Secrets and variables →
Actions*, crea:

- `CLOUDFLARE_API_TOKEN`: token con el permiso *Edit Cloudflare Workers* (plantilla de Cloudflare).
- `CLOUDFLARE_ACCOUNT_ID`: el ID de tu cuenta (sale en el panel de Cloudflare).

El workflow `.github/workflows/actualizar-y-publicar.yml`:

- **cada lunes** consulta el SERCOP, guarda los registros nuevos en `data/` y vuelve a publicar;
- **en cada push a `main`** compila y publica;
- se puede lanzar a mano desde la pestaña *Actions*.

Sin los secretos, el workflow igual actualiza datos y compila, pero no publica.

## Datos que se editan a mano

| Archivo | Contenido |
|---|---|
| `data/gad.json` | Autoridades, rendición de cuentas, asignación anual, reglas de sueldos |
| `data/otras-instituciones.json` | Obras de la Prefectura y el Municipio en Ilumán |
| `data/correcciones.json` | Registro público de correcciones (`[{ "fecha": "2026-12-01", "texto": "..." }]`) |
| `src/config.ts` | Título, correo de contacto (derecho de respuesta) |

## Políticas editoriales

Están publicadas en `/metodologia/`. En resumen: solo información pública con su fuente; datos separados de
opiniones; preguntas, no acusaciones; personal de base sin nombres; contratistas sin nombres (enlace al registro oficial); correcciones visibles y derecho de respuesta.

---

> **Nota:** La página web no está actualizada y los datos mostrados pueden estar desactualizados.
