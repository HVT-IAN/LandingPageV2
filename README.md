# LandingPageV2 — Landing

Landing estática del portafolio de **Ian Oscani**, publicada con **GitHub Pages**.

Este repositorio contiene únicamente la landing. La API y el panel de administración
viven en repositorios separados:

| Repositorio | Contenido |
|---|---|
| **LandingPageV2** (este) | HTML, CSS, JavaScript e imágenes de la landing. |
| [LandingPageV2-API](https://github.com/HVT-IAN/LandingPageV2-API) | API FastAPI (REST + GraphQL), base de datos y build del panel. |
| [LandingPageV2-CMS](https://github.com/HVT-IAN/LandingPageV2-CMS) | Código fuente del panel (Vite + React + TypeScript). |

## Estructura

```text
index.html            Landing
favicon.svg
Css/                  Estilos
JavaScript/           Interacción, 3D y consumo de la API
img/                  Imágenes
.github/workflows/    Publicación en GitHub Pages
```

## Desarrollo local

Abre `index.html` con Live Server (o cualquier servidor estático). La landing detecta
si estás en local y consume la API en `http://127.0.0.1:8000/api/v1/public`.

Para levantar la API, sigue el README de
[LandingPageV2-API](https://github.com/HVT-IAN/LandingPageV2-API).

## API

La URL de producción está en `JavaScript/script.js`:

```js
const API_PRODUCCION = "https://cms-landingandblog.onrender.com/api/v1/public";
```

La landing usa:

- `GET /api/v1/public/landing` — contenido publicado (con respaldo en el HTML actual).
- `POST /api/v1/public/contact` — formulario de contacto.

Si cambias el servicio de Render, actualiza `API_PRODUCCION`.

## Despliegue

Cada push a `main` ejecuta `.github/workflows/pages.yml`, que publica solo
`index.html`, `favicon.svg`, `Css/`, `JavaScript/` e `img/` en GitHub Pages.

La API y el panel se despliegan por separado desde
[LandingPageV2-API](https://github.com/HVT-IAN/LandingPageV2-API) en Render.

## Documentación relacionada

- [API GraphQL](https://github.com/HVT-IAN/LandingPageV2-API/blob/main/docs/graphql/README.md)
- [API REST](https://github.com/HVT-IAN/LandingPageV2-API/blob/main/docs/REST.md)
- [Despliegue API + Neon](https://github.com/HVT-IAN/LandingPageV2-API/blob/main/docs/DEPLOY.md)
- [Panel de administración](https://github.com/HVT-IAN/LandingPageV2-CMS/blob/main/docs/README.md)
- [Métricas de tráfico](https://github.com/HVT-IAN/LandingPageV2-API/blob/main/docs/METRICAS.md)
