#!/usr/bin/env bash
# Carga las claves de API REST de Izipay en este servidor y activa el pago con
# tarjeta. Se corre dos veces: con las claves de TEST y, pasadas las pruebas,
# con las de PRODUCCIÓN.
#
#   ./configurar-izipay.sh
#
# Back Office Vendedor → Configuración → Tienda → (tu tienda) → Claves de API REST.
# Comprueba las claves con Izipay antes de guardar: si algo no cuadra, no cambia
# nada. Lo que se escribe no aparece en pantalla ni queda en el historial.
set -euo pipefail
cd "$(dirname "$0")"
ARCHIVO=.env.api
[ -f "$ARCHIVO" ] || { echo "Falta $ARCHIVO: sigue antes el README."; exit 1; }
umask 077

fallar() { echo; echo "✗ $1"; echo "  No se cambió nada."; exit 1; }
pedir() { # variable, texto, oculto
  local valor
  if [ "${3:-}" = oculto ]; then read -rsp "$2: " valor; echo; else read -rp "$2: " valor; fi
  printf -v "$1" '%s' "$(printf '%s' "$valor" | tr -d '[:space:]')"
}

echo "Copia las cuatro claves del MISMO modo (TEST o PRODUCCIÓN)."
echo
pedir USUARIO    "1. ID de usuario (8 números)"
pedir CONTRASENA "2. Contraseña (no se ve al pegarla)" oculto
pedir PUBLICA    "3. Clave pública"
pedir HMAC       "4. Clave HMAC-SHA-256 (no se ve al pegarla)" oculto

[[ $USUARIO =~ ^[0-9]{8}$ ]] || fallar "El ID de usuario son 8 números."
case $CONTRASENA in
  testpassword_*) MODO=TEST;       PATRON="^$USUARIO:testpublickey_[A-Za-z0-9]+$" ;;
  prodpassword_*) MODO=PRODUCCIÓN; PATRON="^$USUARIO:publickey_[A-Za-z0-9]+$" ;;
  *) fallar "La contraseña empieza por testpassword_ o prodpassword_." ;;
esac
[[ $CONTRASENA =~ ^[A-Za-z0-9_]+$ ]] || fallar "La contraseña tiene caracteres extraños: cópiala de nuevo."
[[ $PUBLICA =~ $PATRON ]] || fallar "La clave pública no es la de $MODO de la tienda $USUARIO."
[[ $HMAC =~ ^[A-Za-z0-9]{20,}$ ]] || fallar "La clave HMAC-SHA-256 no parece completa."

CUENTAS=
if [ "$MODO" = TEST ]; then
  echo
  echo "Con las claves de TEST no se cobra dinero real, así que solo estas cuentas verán el formulario."
  read -rp "Correos separados por coma [pruebas@kooalyedu.com]: " CUENTAS
  CUENTAS=$(printf '%s' "${CUENTAS:-pruebas@kooalyedu.com}" | tr -d '[:space:]')
fi

echo; echo "Comprobando las claves con Izipay…"
# Por la entrada estándar: en los argumentos, la contraseña se vería en la lista de procesos.
RESPUESTA=$(printf 'user = "%s:%s"\n' "$USUARIO" "$CONTRASENA" | curl -sS -m 20 -K - \
  -H 'Content-Type: application/json' -d '{"value":"kooaly"}' \
  https://api.micuentaweb.pe/api-payment/V4/Charge/SDKTest) || fallar "No se pudo conectar con Izipay."
grep -q '"status":"SUCCESS"' <<<"$RESPUESTA" || fallar "Izipay rechazó el usuario o la contraseña."

export USUARIO CONTRASENA PUBLICA HMAC CUENTAS
NUEVO=$(mktemp "$ARCHIVO.XXXXXX")
trap 'rm -f "$NUEVO"' EXIT
awk '
  BEGIN {
    v["PAGOS_MODO"] = "izipay"; v["IZIPAY_USUARIO"] = ENVIRON["USUARIO"]
    v["IZIPAY_CONTRASENA"] = ENVIRON["CONTRASENA"]; v["IZIPAY_CLAVE_PUBLICA"] = ENVIRON["PUBLICA"]
    v["IZIPAY_CLAVE_HMAC"] = ENVIRON["HMAC"]; v["IZIPAY_CUENTAS_PRUEBA"] = ENVIRON["CUENTAS"]
  }
  { k = $0; sub(/=.*/, "", k); if (k in v) { if (!(k in visto)) print k "=" v[k]; visto[k] = 1 } else print }
  END { for (k in v) if (!(k in visto)) print k "=" v[k] }
' "$ARCHIVO" > "$NUEVO"
chmod 600 "$NUEVO"
cp -p "$ARCHIVO" "$ARCHIVO.anterior"
mv "$NUEVO" "$ARCHIVO"

if docker compose up -d --wait api >/dev/null 2>&1; then
  # Los formularios ya abiertos son del modo anterior: que se pidan de nuevo.
  docker compose exec -T bd psql -U postgres -d kooaly_empresa -qc \
    "UPDATE ordenes_pago SET form_token = NULL WHERE estado = 'pendiente'" >/dev/null 2>&1 || true
  echo "✓ Listo: Izipay activo en modo $MODO."
  [ "$MODO" = TEST ] && echo "  Formulario visible solo para: $CUENTAS"
  echo "  URL de notificación (IPN): https://kooalyedu.com/api/v1/pagos/izipay/ipn"
else
  mv "$ARCHIVO.anterior" "$ARCHIVO"
  docker compose up -d --wait api >/dev/null 2>&1 || true
  fallar "La API no arrancó con esas claves; se restauró la configuración anterior."
fi
