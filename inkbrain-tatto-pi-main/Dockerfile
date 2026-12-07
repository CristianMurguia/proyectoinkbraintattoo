# Usamos una versión ligera de Python
FROM python:3.12-slim

# Evita que Python escriba archivos .pyc en el contenedor
ENV PYTHONDONTWRITEBYTECODE 1
# Evita que Python almacene en búfer los flujos de salida (para ver los logs en vivo)
ENV PYTHONUNBUFFERED 1

# Definir el directorio de trabajo dentro del contenedor
WORKDIR /app

# Copiar el archivo de requerimientos e instalar dependencias
COPY requirements.txt /app/
RUN pip install --no-cache-dir -r requirements.txt

# Copiar todo el código del proyecto al contenedor
COPY . /app/

# Exponer el puerto donde corre FastAPI
EXPOSE 8000

# Comando para arrancar Uvicorn
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]