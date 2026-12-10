# Imagen de la API fake (json-server + Swagger UI)
FROM node:22-alpine
WORKDIR /api
RUN npm install --no-audit --no-fund json-server@0.17.4 swagger-ui-express@5
COPY api/server.js api/openapi.json ./
ENV DB_FILE=/data/db.json
EXPOSE 3000
CMD ["node", "server.js"]
