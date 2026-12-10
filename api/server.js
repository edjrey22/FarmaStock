// api/server.js — API REST fake (json-server) + documentación interactiva con Swagger UI
//   API:     http://localhost:3000/productos
//   Swagger: http://localhost:3000/docs
const path = require('path');
const jsonServer = require('json-server');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./openapi.json');

const PORT = process.env.PORT || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, '..', 'db.json');

const server = jsonServer.create();
const router = jsonServer.router(DB_FILE);

server.use('/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'FarmaStock API' }));
server.use(jsonServer.defaults()); // CORS, logs y página de inicio
server.use(router);

server.listen(PORT, () => {
  console.log(`FarmaStock API  -> http://localhost:${PORT}/productos`);
  console.log(`Swagger UI      -> http://localhost:${PORT}/docs`);
});
