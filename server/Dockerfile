# TutorSetu API server only (frontend is deployed separately).
# Build from the repo root: docker build -f server/Dockerfile -t tutorsetu-api .

FROM node:20-alpine
ENV NODE_ENV=production \
    PORT=8080 \
    UPLOAD_DIR=uploads
WORKDIR /app/server

COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server/src ./src
COPY server/data ./data
COPY shared /app/shared
RUN mkdir -p uploads/public uploads/private && chown -R node:node /app
USER node

EXPOSE 8080
CMD ["node", "src/index.js"]
