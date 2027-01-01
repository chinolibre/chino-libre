#!/usr/bin/env python3
"""Abre la página en este computador para trabajar en el diseño. No arma nada: sirve los archivos de app/ y de web/portada/ tal como están, así que basta guardar y recargar.

  python3 web/ver.py [puerto]      la presentación en http://localhost:8000/ y la app en http://localhost:8000/app/

Solo atiende a este computador. Va sin cuentas ni Mesa de escucha. Si no está el juez de pronunciación, contesta ejemplo-juez.js: respuestas inventadas, con una franja amarilla que lo dice y deja elegir cuál ver.
No es la página que se publica: esa la arma web/armar.py, con sus reglas de seguridad.
"""
import json, re, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

AQUI = Path(__file__).resolve().parent; RAIZ = AQUI.parent; APP, PORTADA = RAIZ / "app", AQUI / "portada"
AJUSTES = {"version": "en este computador", "cuenta": None, "juezMB": 87, "modelo": "", "codigo": "", "mesa": False, "portada": True, "pesados": []}
FALTA = "<!DOCTYPE html><html lang=es><meta charset=utf-8><title>No está en esta copia</title><body style='font:18px system-ui;max-width:30rem;margin:15vh auto;padding:0 20px'><p>Esta parte no está en la copia para trabajar en el diseño.</p><p><a href='/'>Volver</a></p>"


def sin_notas(h): return re.sub(r"[ \t]*<!--.*?-->\n?", "", h, flags=re.S)
def presentacion():
    h = sin_notas((PORTADA / "index.html").read_text("utf-8")); h = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n', "", h)
    return h.replace("__GUION__", (PORTADA / "guion.js").read_text("utf-8")).replace("__PIE__", ' <a href="contribuir/">Ayudar con tu oído</a> <a href="escucha/">Mesa de escucha</a>').replace("<body>", '<body class="prueba">')
def contribuir():
    h = sin_notas((PORTADA / "contribuir.html").read_text("utf-8")); h = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n', "", h)
    return re.sub(r" *<(li|p) data-codigo>.*?</\1>\n", "", h, flags=re.S).replace("__AVISO_MESA__", ' <a href="../privacidad.html">Leer la política de privacidad</a>')
def la_app():
    h = (APP / "index.html").read_text("utf-8"); return h.replace("<body>", '<body>\n<script src="web/anfitrion-web.js"></script>' + ("" if (APP / "pronunciacion/grande/juez-worker.js").exists() else '\n<script src="web/ejemplo-juez.js"></script>'), 1)
def silaba(k): # las dos de la presentación salen de los paquetes de voz
    n, i, l, *_ = json.loads((APP / "datos/voces.json").read_text("utf-8"))[k]; return (APP / f"datos/voces/{n}.bin").read_bytes()[i:i + l]


class Pagina(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".wasm": "application/wasm", ".woff2": "font/woff2", ".bin": "application/octet-stream"}
    def log_message(self, *a): pass
    def end_headers(self): self.send_header("Cache-Control", "no-store"); super().end_headers()
    def da(self, x, tipo="text/html; charset=utf-8", estado=200):
        b = x.encode() if isinstance(x, str) else x; self.send_response(estado); self.send_header("Content-Type", tipo); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        r = unquote(urlsplit(self.path).path)
        if r in ("/app", "/contribuir", "/escucha"): self.send_response(301); self.send_header("Location", r + "/"); return self.end_headers()
        try:
            if r in ("/", "/index.html"): return self.da(presentacion())
            if r in ("/contribuir/", "/contribuir/index.html"): return self.da(contribuir())
            if r in ("/app/", "/app/index.html"): return self.da(la_app())
            if r == "/app/web/anfitrion-web.js": return self.da((AQUI / "anfitrion-web.js").read_text("utf-8").replace("__CONFIG__", json.dumps(AJUSTES, ensure_ascii=False)), "text/javascript; charset=utf-8")
            if r == "/app/web/ejemplo-juez.js": return self.da((AQUI / "ejemplo-juez.js").read_text("utf-8"), "text/javascript; charset=utf-8")
            if r == "/entrada.js": return self.da(re.sub(r"  // A quien se queda leyendo.*?\n.*?__ADELANTA__.*?\n\n?", "", (PORTADA / "entrada.js").read_text("utf-8")), "text/javascript; charset=utf-8") # en local no hace falta adelantar nada
            if r == "/sw.js": return self.send_error(404) # ni dejar en localhost un servicio sin conexión
            if r in ("/wen3.mp3", "/wen4.mp3"): return self.da(silaba(r[1:5]), "audio/mpeg")
        except FileNotFoundError as e: return self.da(f"falta {e.filename}: ¿corriste herramientas/pesados.py traer?", "text/plain; charset=utf-8", 404)
        if r.endswith("privacidad.html") or r.startswith("/escucha/"): return self.da(FALTA)
        super().do_GET()
    do_HEAD = do_GET
    def translate_path(self, ruta):
        r = unquote(urlsplit(ruta).path)
        for pre, c in (("/app/web/licencias/", RAIZ / "apk/licencias"), ("/app/web/iconos/", AQUI / "iconos"), ("/web/iconos/", AQUI / "iconos"), ("/app/", APP), ("/", PORTADA)):
            if r.startswith(pre):
                p = (c / r[len(pre):]).resolve(); return str(p if p.is_relative_to(c) else c / "no-existe")
    def list_directory(self, p): self.send_error(404)


if __name__ == "__main__":
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"Presentación: http://localhost:{puerto}/\nApp:          http://localhost:{puerto}/app/\nPara cerrar, Ctrl+C.", flush=True)
    try: ThreadingHTTPServer(("127.0.0.1", puerto), Pagina).serve_forever()
    except KeyboardInterrupt: pass
