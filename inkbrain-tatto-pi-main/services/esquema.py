# services/esquema.py
# Esquema de la base de datos. Se aplica al arrancar la API: crea las tablas que falten y agrega
# las columnas nuevas. Todo usa IF NOT EXISTS, así que correrlo varias veces no cambia nada
# ni borra datos.
from database import get_db_connection

TABLAS = [
    """
    CREATE TABLE IF NOT EXISTS usuarios (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        nombre TEXT NOT NULL,
        email TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        rol TEXT NOT NULL CHECK (rol IN ('cliente', 'tatuador', 'admin')),
        email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
        activo BOOLEAN NOT NULL DEFAULT TRUE,
        invitacion_pendiente BOOLEAN NOT NULL DEFAULT FALSE,
        verificacion_token_hash TEXT,
        verificacion_expira TIMESTAMP,
        verificacion_enviada_en TIMESTAMP,
        fecha_registro TIMESTAMP NOT NULL DEFAULT NOW()
    );
    """,
    """
    CREATE TABLE IF NOT EXISTS perfiles_tatuadores (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        usuario_id UUID NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
        especialidad TEXT,
        tarifa_base NUMERIC(10, 2) CHECK (tarifa_base >= 0),
        bio TEXT
    );
    """,
    """
    CREATE TABLE IF NOT EXISTS disenos_ia (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        cliente_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
        prompt_utilizado TEXT NOT NULL,
        s3_url_imagen TEXT,
        fecha_generacion TIMESTAMP NOT NULL DEFAULT NOW()
    );
    """,
    """
    CREATE TABLE IF NOT EXISTS citas (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        cliente_id UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
        tatuador_id UUID REFERENCES usuarios(id) ON DELETE SET NULL,
        diseno_id UUID REFERENCES disenos_ia(id) ON DELETE SET NULL,
        fecha_cita TIMESTAMP NOT NULL,
        precio_pactado NUMERIC(10, 2),
        horas_duracion NUMERIC(4, 1) NOT NULL DEFAULT 1 CHECK (horas_duracion > 0),
        estado TEXT NOT NULL DEFAULT 'pendiente',
        notas_adicionales TEXT,
        fecha_creacion TIMESTAMP NOT NULL DEFAULT NOW()
    );
    """,
    """
    CREATE TABLE IF NOT EXISTS pagos (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        cita_id UUID NOT NULL UNIQUE REFERENCES citas(id) ON DELETE CASCADE,
        monto_total NUMERIC(10, 2) NOT NULL CHECK (monto_total > 0),
        monto_anticipo NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (monto_anticipo >= 0),
        estado_pago TEXT NOT NULL,
        metodo_pago TEXT NOT NULL,
        fecha_pago TIMESTAMP NOT NULL DEFAULT NOW()
    );
    """,
    """
    CREATE TABLE IF NOT EXISTS gamificacion_puntos (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        usuario_id UUID NOT NULL UNIQUE REFERENCES usuarios(id) ON DELETE CASCADE,
        puntos_acumulados INTEGER NOT NULL DEFAULT 0 CHECK (puntos_acumulados >= 0),
        nivel_actual TEXT NOT NULL DEFAULT 'Bronce',
        ultima_actualizacion TIMESTAMP NOT NULL DEFAULT NOW()
    );
    """,
]

# Para bases que ya existían antes de estos cambios
MIGRACIONES = [
    """
    ALTER TABLE usuarios
        ADD COLUMN IF NOT EXISTS email_verificado BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS verificacion_token_hash TEXT,
        ADD COLUMN IF NOT EXISTS verificacion_expira TIMESTAMP,
        ADD COLUMN IF NOT EXISTS verificacion_enviada_en TIMESTAMP;
    """,
    # Administrador del estudio, bajas de cuentas e invitaciones a tatuadores
    """
    ALTER TABLE usuarios
        ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS invitacion_pendiente BOOLEAN NOT NULL DEFAULT FALSE,
        DROP CONSTRAINT IF EXISTS usuarios_rol_check,
        ADD CONSTRAINT usuarios_rol_check CHECK (rol IN ('cliente', 'tatuador', 'admin'));
    """,
    # Evita dos cuentas con el mismo correo aunque lleguen dos registros al mismo tiempo
    "CREATE UNIQUE INDEX IF NOT EXISTS usuarios_email_unico ON usuarios (LOWER(email));",
    "CREATE INDEX IF NOT EXISTS usuarios_verificacion_token ON usuarios (verificacion_token_hash);",
    # Lo que el cliente eligió en el estudio, para que el tatuador vea el diseño y la cotización
    """
    ALTER TABLE citas
        ADD COLUMN IF NOT EXISTS estilo TEXT,
        ADD COLUMN IF NOT EXISTS zona_cuerpo TEXT,
        ADD COLUMN IF NOT EXISTS tamano_cm NUMERIC(5, 1),
        ADD COLUMN IF NOT EXISTS color TEXT,
        ADD COLUMN IF NOT EXISTS descripcion TEXT,
        ADD COLUMN IF NOT EXISTS imagen_diseno TEXT,
        ADD COLUMN IF NOT EXISTS motivo_reagenda TEXT;
    """,
    # Búsqueda de choques en la agenda del tatuador
    "CREATE INDEX IF NOT EXISTS citas_agenda_tatuador ON citas (tatuador_id, fecha_cita);",
    "CREATE INDEX IF NOT EXISTS citas_cliente ON citas (cliente_id);",
    # Huella SHA-256 de la imagen del diseño, para comprobar que no cambió
    "ALTER TABLE citas ADD COLUMN IF NOT EXISTS imagen_sha256 TEXT;",
    # Verificación en dos pasos (TOTP): secreto cifrado, último intervalo usado (contra reuso),
    # hashes de los códigos de respaldo y bloqueo temporal tras varios códigos incorrectos
    """
    ALTER TABLE usuarios
        ADD COLUMN IF NOT EXISTS mfa_activo BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS mfa_secreto TEXT,
        ADD COLUMN IF NOT EXISTS mfa_ultimo_paso BIGINT NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS mfa_respaldo TEXT,
        ADD COLUMN IF NOT EXISTS mfa_fallos INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS mfa_bloqueado_hasta TIMESTAMP;
    """,
    # Inicio de sesión con Google: identificador de la cuenta de Google y código de un solo uso
    """
    ALTER TABLE usuarios
        ADD COLUMN IF NOT EXISTS google_sub TEXT,
        ADD COLUMN IF NOT EXISTS google_canje_hash TEXT,
        ADD COLUMN IF NOT EXISTS google_canje_expira TIMESTAMP;
    """,
    "CREATE UNIQUE INDEX IF NOT EXISTS usuarios_google_sub ON usuarios (google_sub) WHERE google_sub IS NOT NULL;",
    # Límite de intentos en los endpoints de acceso (services/limites.py); la clave es un hash
    """
    CREATE TABLE IF NOT EXISTS intentos_acceso (
        clave TEXT NOT NULL,
        creado TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    """,
    "CREATE INDEX IF NOT EXISTS intentos_acceso_clave ON intentos_acceso (clave, creado);",
]


def aplicar_migraciones() -> None:
    try:
        conn = get_db_connection()
    except Exception as e:
        print(f"AVISO: no se aplicó el esquema (sin conexión a la BD): {e}", flush=True)
        return
    cursor = conn.cursor()
    try:
        for sql in TABLAS + MIGRACIONES:
            try:
                cursor.execute(sql)
                conn.commit()
            except Exception as e:
                conn.rollback()
                print(f"AVISO: cambio de esquema no aplicado ({e}).", flush=True)
        cursor.execute(
            "SELECT string_agg(table_name, ', ' ORDER BY table_name) AS tablas "
            "FROM information_schema.tables WHERE table_schema = 'public';"
        )
        print(f"Base de datos lista. Tablas: {cursor.fetchone()['tablas']}", flush=True)
    finally:
        cursor.close()
        conn.close()
