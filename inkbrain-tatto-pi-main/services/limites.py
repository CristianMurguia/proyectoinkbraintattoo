# services/limites.py
# Límite de intentos en los endpoints de acceso, contra ataques de fuerza bruta (probar muchas
# contraseñas en una cuenta) y de relleno de credenciales (probar muchas cuentas desde un equipo).
#
# Cada intento se anota en la tabla intentos_acceso con una "clave" (p. ej. la cuenta o la IP) y se
# cuentan los de la ventana de tiempo. Al llegar al máximo la API responde 429 con Retry-After.
# Se guarda en la BD (no en memoria) para que no se pierda al reiniciar ni dependa del proceso.
#
# Las claves se guardan como hash SHA-256: la tabla no contiene correos ni IP en claro.
#
# Límite por cuenta: no se puede evadir. Límite por IP: la IP sale de X-Forwarded-For (Render),
# que un atacante puede falsear; por eso es una capa extra, no la principal.
import hashlib
import os
from dataclasses import dataclass

from fastapi import HTTPException, Request

from database import get_db_connection

ACTIVO = os.getenv("LIMITAR_INTENTOS", "1") != "0"


@dataclass(frozen=True)
class Limite:
    nombre: str
    maximo: int
    minutos: int


# Inicio de sesión: contraseñas incorrectas
LOGIN_CUENTA = Limite("login-cuenta", 5, 15)
LOGIN_IP = Limite("login-ip", 20, 15)
# Correos: crear cuentas y pedir enlaces (cada uno envía un correo)
REGISTRO_IP = Limite("registro-ip", 5, 60)
REENVIO_CUENTA = Limite("reenvio-cuenta", 3, 60)
REENVIO_IP = Limite("reenvio-ip", 10, 60)
# Enlaces y códigos de un solo uso (verificar correo, invitación, canje de Google, segundo factor)
ENLACES_IP = Limite("enlaces-ip", 20, 15)


def ip_de(request: Request) -> str:
    # uvicorn corre con --proxy-headers: request.client ya es la IP del visitante según Render
    return request.client.host if request.client else "desconocida"


def _clave(limite: Limite, valor: str) -> str:
    return hashlib.sha256(f"{limite.nombre}:{valor.strip().lower()}".encode()).hexdigest()


def _demasiados(segundos: int) -> HTTPException:
    minutos = max(1, -(-segundos // 60))
    return HTTPException(
        status_code=429,
        detail={"codigo": "demasiados_intentos",
                "mensaje": f"Demasiados intentos. Espera {minutos} {'minuto' if minutos == 1 else 'minutos'} e inténtalo de nuevo."},
        headers={"Retry-After": str(max(1, segundos))},
    )


def comprobar(*pares: tuple[Limite, str]) -> None:
    """Lanza 429 si alguna de las claves ya llegó a su máximo de intentos en la ventana."""
    if not ACTIVO:
        return
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        for limite, valor in pares:
            cursor.execute(
                """
                SELECT COUNT(*) AS n,
                       CEIL(EXTRACT(EPOCH FROM MIN(creado) + %s * INTERVAL '1 minute' - NOW()))::int AS espera
                FROM intentos_acceso WHERE clave = %s AND creado > NOW() - %s * INTERVAL '1 minute';
                """,
                (limite.minutos, _clave(limite, valor), limite.minutos),
            )
            fila = cursor.fetchone()
            if fila["n"] >= limite.maximo:
                raise _demasiados(fila["espera"] or 60)
    finally:
        cursor.close()
        conn.close()


def anotar(*pares: tuple[Limite, str]) -> None:
    """Cuenta un intento (en su propia conexión: queda guardado aunque la petición falle)."""
    if not ACTIVO:
        return
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.executemany("INSERT INTO intentos_acceso (clave) VALUES (%s);", [(_clave(l, v),) for l, v in pares])
        # Limpieza: los intentos de más de un día ya no cuentan para ningún límite
        cursor.execute("DELETE FROM intentos_acceso WHERE creado < NOW() - INTERVAL '1 day';")
        conn.commit()
    finally:
        cursor.close()
        conn.close()


def olvidar(*pares: tuple[Limite, str]) -> None:
    """Borra los intentos fallidos (p. ej. de una cuenta que acaba de entrar bien)."""
    if not ACTIVO:
        return
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM intentos_acceso WHERE clave = ANY(%s);", ([_clave(l, v) for l, v in pares],))
        conn.commit()
    finally:
        cursor.close()
        conn.close()
