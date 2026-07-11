FROM node:24-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:24-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=80
ENV DATA_FILE=/data/study-plan-data.json
ENV MAX_DATA_BODY_MB=16

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server

RUN mkdir -p /data/uploads \
  && addgroup -S studyplan \
  && adduser -S studyplan -G studyplan \
  && chown -R studyplan:studyplan /app /data

USER studyplan

EXPOSE 80

CMD ["node", "server/server.mjs"]
