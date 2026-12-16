#!/bin/sh
# Se ejecuta una sola vez, al crear el volumen. Dos roles sin privilegios: el
# dueño de las tablas, que solo migra, y el de la API, que lee y escribe filas
# bajo RLS. El superusuario no sale de este contenedor.
set -eu
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d postgres -v dueno="$APP_DB_PASSWORD" -v api="$API_DB_PASSWORD" <<'SQL'
CREATE ROLE kooaly_empresa LOGIN PASSWORD :'dueno' NOSUPERUSER NOCREATEDB NOCREATEROLE;
CREATE ROLE kooaly_api LOGIN PASSWORD :'api' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE DATABASE kooaly_empresa OWNER kooaly_empresa;
REVOKE CONNECT ON DATABASE kooaly_empresa FROM PUBLIC;
GRANT CONNECT ON DATABASE kooaly_empresa TO kooaly_api;
SQL
