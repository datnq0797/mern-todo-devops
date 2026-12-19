# ---- Backend ExpressJS ----
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

# Cai dependency truoc de tan dung cache layer
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# Chay bang user khong phai root
USER node
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8000/api/health || exit 1
CMD ["node", "server.js"]
