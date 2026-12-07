FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# INSTALAR_AR=1 agrega rembg (quitar fondo para AR). Pesa ~1 GB: docker-compose lo activa en local;
# en Render gratis se deja en 0.
ARG INSTALAR_AR=0
COPY requirements.txt requirements-ar.txt /app/
RUN pip install --no-cache-dir -r requirements.txt \
    && if [ "$INSTALAR_AR" = "1" ]; then pip install --no-cache-dir -r requirements-ar.txt; fi

COPY . /app/

# Render indica el puerto en PORT; en local se usa 8000.
EXPOSE 8000
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
