FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core libcairo2 libpango-1.0-0 libpangoft2-1.0-0 libreoffice-writer && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN --mount=type=secret,id=forma_build_ca \
    if [ -s /run/secrets/forma_build_ca ]; then \
      PIP_CERT=/run/secrets/forma_build_ca pip install --no-cache-dir -r requirements.txt; \
    else \
      pip install --no-cache-dir -r requirements.txt; \
    fi
COPY --chown=10001:10001 backend backend
COPY --chown=10001:10001 frontend frontend
RUN mkdir data && chown 10001:10001 data
USER 10001:10001
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
