# crear_admin.py
# Da el rol de administrador del estudio a un correo. Uso, con la API corriendo en Docker:
#
#   docker exec inkbrain_api python crear_admin.py correo@ejemplo.com
#       - Si la cuenta ya existe (con el correo confirmado), la convierte en administrador.
#       - Si no existe, la crea y le envía por correo una invitación para elegir su contraseña.
#         Opcional: --nombre "Nombre que se muestra"  (por defecto "Administración InkBrain").
#
#   docker exec inkbrain_api python crear_admin.py correo@ejemplo.com --quitar
#       - Le quita el rol de administrador (queda como cliente).
#
#   docker exec inkbrain_api python crear_admin.py correo@ejemplo.com --restablecer-mfa
#       - Quita la verificación en dos pasos de esa cuenta (p. ej. si perdió el teléfono y sus códigos
#         de respaldo). Al volver a entrar tendrá que activarla de nuevo si es administrador.
import argparse
import sys

from fastapi import HTTPException

from database import get_db_connection
from services.correo import enviar_invitacion, normalizar_correo
from services.esquema import aplicar_migraciones
from services.seguridad import HORAS_VALIDEZ_INVITACION, contrasena_inutilizable, nuevo_token_verificacion


def main() -> int:
    parser = argparse.ArgumentParser(description="Da o quita el rol de administrador.")
    parser.add_argument("email")
    parser.add_argument("--quitar", action="store_true", help="quita el rol de administrador")
    parser.add_argument("--restablecer-mfa", action="store_true", help="quita la verificación en dos pasos de la cuenta")
    parser.add_argument("--nombre", default="Administración InkBrain", help="nombre para una cuenta nueva")
    args = parser.parse_args()

    try:
        email = normalizar_correo(args.email)
    except HTTPException as e:
        print(e.detail)
        return 1

    aplicar_migraciones()
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "SELECT id, nombre, rol, email_verificado, invitacion_pendiente FROM usuarios WHERE LOWER(email) = %s FOR UPDATE;",
            (email,),
        )
        cuenta = cursor.fetchone()

        if args.restablecer_mfa:
            if not cuenta:
                print("No existe una cuenta con ese correo.")
                return 1
            cursor.execute(
                """
                UPDATE usuarios SET mfa_activo = FALSE, mfa_secreto = NULL, mfa_respaldo = NULL,
                                    mfa_ultimo_paso = 0, mfa_fallos = 0, mfa_bloqueado_hasta = NULL
                WHERE id = %s;
                """,
                (cuenta["id"],),
            )
            conn.commit()
            print(f"Listo: se quitó la verificación en dos pasos de {cuenta['nombre']}.")
            return 0

        if args.quitar:
            if not cuenta or cuenta["rol"] != "admin":
                print("Esa cuenta no es de administrador.")
                return 1
            cursor.execute("UPDATE usuarios SET rol = 'cliente' WHERE id = %s;", (cuenta["id"],))
            conn.commit()
            print(f"Listo: {cuenta['nombre']} ya no es administrador (quedó como cliente).")
            return 0

        if cuenta:
            if not cuenta["email_verificado"] and not cuenta["invitacion_pendiente"]:
                print("Esa cuenta existe pero todavía no confirma su correo. Que abra el enlace de confirmación y vuelve a intentarlo.")
                return 1
            cursor.execute("UPDATE usuarios SET rol = 'admin', activo = TRUE WHERE id = %s;", (cuenta["id"],))
            conn.commit()
            print(f"Listo: {cuenta['nombre']} ahora es administrador. Debe volver a cargar la página.")
            return 0

        token, token_hash = nuevo_token_verificacion()
        cursor.execute(
            """
            INSERT INTO usuarios (nombre, email, password_hash, rol, email_verificado, invitacion_pendiente,
                                  verificacion_token_hash, verificacion_expira, verificacion_enviada_en)
            VALUES (%s, %s, %s, 'admin', FALSE, TRUE, %s, NOW() + %s * INTERVAL '1 hour', NOW());
            """,
            (args.nombre, email, contrasena_inutilizable(), token_hash, HORAS_VALIDEZ_INVITACION),
        )
        try:
            enviar_invitacion(email, args.nombre, token, HORAS_VALIDEZ_INVITACION, "admin")
        except HTTPException as e:
            conn.rollback()
            print(f"No se creó la cuenta: {e.detail}")
            return 1
        conn.commit()
        print(f"Listo: se creó la cuenta de administrador y se envió una invitación a {email} "
              f"para elegir la contraseña (vence en {HORAS_VALIDEZ_INVITACION} horas).")
        return 0
    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    sys.exit(main())
