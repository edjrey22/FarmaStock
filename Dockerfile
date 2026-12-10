# ---------- Etapa 1: Build ----------
# La guía sugiere node:20-alpine, pero Angular 22 requiere Node >= 22.22, por eso se usa node:22-alpine
FROM node:22-alpine AS build
WORKDIR /app

# Primero solo package*.json para aprovechar la caché de capas de Docker
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build -- --configuration=production

# ---------- Etapa 2: Servidor web ----------
FROM nginx:alpine
# Configuración propia para soportar el enrutamiento de la SPA
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Solo se copian los archivos estáticos compilados (imagen final ligera, sin Node)
COPY --from=build /app/dist/farmastock/browser /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
