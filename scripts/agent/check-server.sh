#!/usr/bin/env bash
# Uso: check-server.sh <url-base>   (por ejemplo https://laislacafepicnic.com)
base="${1:?falta la URL base}"; fail=0
browser='Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
md='Accept: text/markdown'

check() { # ruta, cabecera Accept, código, tipo, texto que debe aparecer
  local out code type
  out=$(curl -sS -m 20 -H "$2" -w '\n%{http_code} %{content_type}' "$base$1")
  read -r code type <<<"${out##*$'\n'}"
  if [[ $code == "$3" && $type == "$4"* && $out == *"$5"* ]]; then echo "ok    $1 [$2]"
  else echo "FALLA $1 [$2]: $code $type (esperado $3 $4 con \"$5\")"; fail=1; fi
}
header() { # ruta, cabecera Accept, expresión esperada en las cabeceras
  if curl -sS -m 20 -D - -o /dev/null -H "$2" "$base$1" | grep -qiE "$3"; then echo "ok    cabecera $3 en $1"
  else echo "FALLA falta cabecera $3 en $1"; fail=1; fi
}

check /                    "$browser" 200 text/html     '<h1'
check /menu                "$browser" 200 text/html     '<title>La carta'
check /menu/               "$browser" 200 text/html     '<title>La carta'
check /reservar/mesa       "$browser" 200 text/html     '<title>Reservar mesa'
check /                    "$md"      200 text/markdown '# '
check /menu                "$md"      200 text/markdown '# '
check /admin/login         "$browser" 200 text/html     '<div id="root"></div>'
check /reservar/eventos/abc "$browser" 200 text/html    '<div id="root"></div>'
check /reservar/mesa/exito "$browser" 200 text/html     '<div id="root"></div>'
check /no-existe           "$browser" 404 text/html     'Página no encontrada'
check /no-existe           "$md"      404 text/html     'Página no encontrada'
check /reservar            "$browser" 404 text/html     'Página no encontrada'
check /llms.txt            "$browser" 200 text/plain    '# '
check /sitemap.xml         "$browser" 200 application/xml '<urlset'
check /robots.txt          "$browser" 200 text/plain    'Content-Signal'
header /     "$browser" '^link:.*/llms\.txt'
header /     "$browser" '^vary:.*accept([^-]|$)'
header /menu "$md"      '^vary:.*accept([^-]|$)'
exit $fail
