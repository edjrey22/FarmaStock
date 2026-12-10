# FarmaStock — Panel de Administración de Catálogo

Examen final IS-882 Desarrollo Web. Inventario de farmacia con Angular 22 + Angular Material,
búsqueda dinámica con RxJS, formularios reactivos, pruebas Jasmine, Docker y GitHub Actions.

## Cómo ejecutar

```bash
npm install
npm run api      # API fake en http://localhost:3000/productos  ·  Swagger en http://localhost:3000/docs
npm start        # app en http://localhost:4200 (en otra terminal)
```

## Pruebas

```bash
npm test -- --watch=false --browsers=ChromeHeadless
```

## Docker

```bash
docker build -t farmastock .
docker compose up --build   # web en http://localhost:8080 · API en http://localhost:3000
```

## Estructura

```
src/app/
├── shared/       modelo Producto, esquema Zod compartido, diálogo de confirmación
└── productos/    servicio + pruebas, validadores, listado (RxJS) y modal (formularios)
api/              servidor json-server + Swagger UI (openapi.json, requests.http)
.github/workflows/ci-cd.yml   test -> build -> docker
```
