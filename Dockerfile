FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice-writer poppler-utils fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=forma_build_ca \
    if [ -s /run/secrets/forma_build_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/forma_build_ca; fi; \
    npm ci --omit=dev --no-audit --no-fund
COPY --chown=node:node server server
COPY --chown=node:node frontend frontend
COPY --chown=node:node client client
COPY --chown=node:node Forma.env.example ./
RUN mkdir data && chown node:node data
USER node
ENV FORMA_HOST_BIND=0.0.0.0
EXPOSE 8000
CMD ["npm","start"]
