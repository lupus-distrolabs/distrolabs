FROM node:22-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

RUN mkdir -p /app/data/rooms && chmod -R 777 /app/data

ENV PORT=7860
EXPOSE 7860

CMD ["node", "src/server.js"]
