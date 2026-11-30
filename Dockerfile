# syntax=docker/dockerfile:1

# ---------------------------------------------------------------- build stage
FROM node:22-alpine AS build
WORKDIR /app

# `zip` is used to package the Chrome extension for download. Judges should not
# need Node installed to get the real-website half of the product.
RUN apk add --no-cache zip

# Copy manifests first so the dependency layer caches independently of source.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# 1. The web app, served at /. This is the whole demo: it hosts the real
#    Excalidraw from its own npm package and teaches it, plus a built-in
#    practice lesson for anyone with no usable network. `npm run build` also
#    copies Excalidraw's own fonts in, so the studio needs no CDN at runtime.
RUN npm run build

# 2. The Chrome extension — optional, and only for guidance on third-party
#    sites that cannot be hosted in our page. Offered at
#    /ai-mitr-extension.zip. Zipped with a containing folder so that extracting
#    it yields one clean directory to point "Load unpacked" at.
RUN npm run build:extension \
 && cp -r extension-dist ai-mitr-extension \
 && zip -rq dist/ai-mitr-extension.zip ai-mitr-extension \
 && echo "packaged: $(du -h dist/ai-mitr-extension.zip | cut -f1)"

# ---------------------------------------------------------------- serve stage
# AI Mitr has no server-side logic: no SSR, no API routes, no database. Shipping
# a Node runtime would be pure overhead, so the built assets are served by nginx.
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

# This COPY is what guarantees the exposed port serves AI Mitr and not nginx's
# own welcome page.
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 3000

HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
  CMD wget -q --spider http://127.0.0.1:3000/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
