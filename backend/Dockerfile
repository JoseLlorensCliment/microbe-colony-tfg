# Dockerfile para Backend API REST (Node.js + Express + Prisma)
FROM node:20-alpine AS builder

RUN apk add --no-cache openssl

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

RUN npm install

COPY tsconfig.json ./
COPY src ./src

RUN npx prisma generate
RUN npm run build

# Stage de Ejecución
FROM node:20-alpine AS runner

RUN apk add --no-cache openssl

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

COPY package*.json ./
COPY prisma ./prisma/

RUN npm install

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

EXPOSE 4000

# Al arrancar:
#  1. Sincroniza el esquema SIN --accept-data-loss: si un cambio de esquema implicara borrar
#     columnas o tablas con datos, el contenedor se detiene con un error en lugar de borrarlas.
#  2. Ejecuta el seed, que solo carga datos si la base de datos está vacía (SEED_RESET=true fuerza el reinicio).
CMD ["sh", "-c", "npx prisma db push --skip-generate && npx prisma db seed && node dist/src/index.js"]
