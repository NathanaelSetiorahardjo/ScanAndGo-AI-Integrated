FROM node:20-alpine

# Install OpenSSL yang dibutuhkan oleh Prisma di Alpine Linux
RUN apk add --no-cache openssl libc6-compat

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY prisma ./prisma/
RUN npx prisma generate

COPY . .

EXPOSE 8080
CMD ["npm", "run", "start"]