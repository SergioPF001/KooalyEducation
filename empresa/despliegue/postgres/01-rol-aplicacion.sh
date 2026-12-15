#!/bin/sh
# Se ejecuta una sola vez, al crear el volumen. La API entra con un rol sin
# privilegios, dueño solo de su base; el superusuario no sale de este contenedor.
set -eu
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -v clave="$APP_DB_PASSWORD" <<'SQL'
CREATE ROLE kooaly_empresa LOGIN PASSWORD :'clave' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE DATABASE kooaly_empresa OWNER kooaly_empresa;
REVOKE CONNECT ON DATABASE kooaly_empresa FROM PUBLIC;
SQL
