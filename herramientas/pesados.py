#!/usr/bin/env python3
"""Voces, modelos y motor: pesan cientos de MB y no van en la rama principal. Cada paquete vive solo en su propia rama,
`pesados/<nombre>-<huella>`, sin historial; pesados.json, que sí va en `main`, dice qué paquetes usa cada versión y la huella de cada archivo.

  python3 herramientas/pesados.py revisar              ¿están todos en su sitio y son los que dice pesados.json?
  python3 herramientas/pesados.py traer [paquete …]    baja lo que falte o no coincida (o --de CARPETA, sin red)
  python3 herramientas/pesados.py empacar CARPETA      tras cambiar una voz o un modelo: arma los paquetes nuevos y reescribe pesados.json
  python3 herramientas/pesados.py subir CARPETA        sube los paquetes que falten

Cada paquete lleva su huella en el nombre: nunca se reemplaza uno subido, así toda versión vieja de la app se puede rearmar.
"""
import hashlib, io, json, re, subprocess, sys, tarfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
APP, INDICE, RAMAS = RAIZ / "app", RAIZ / "pesados.json", "pesados"
PESADO = {".bin", ".wasm", ".wav", ".mp3"}
# Cada archivo va al primer paquete que lo reclama. Lo dudoso para un repositorio público queda aparte (ver LICENCIAS.md).
PAQUETES = [("detector", r"pronunciacion/detector-"), ("juez-grande", r"pronunciacion/grande/"),
            ("tono-y-motor", r"pronunciacion/(redes|tono)\.bin|pronunciacion/ort"), ("muestras", r"pronunciacion/voz/|datos/ruidos"), ("voces-nuevas", r"datos/voces/(16[7-9]|1[7-9]\d|[2-9]\d\d)\.bin"), ("voces", r"datos/voces/"), ("trazos", r"datos/trazos/")]
# Paquetes que no son de la app web: viven enteros en su carpeta, fuera de app/, y pesados.json lo anota en «en».
FUERA = {"juez-ligero": "apk/modelo-ligero/hub1"}


def huella(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        while b := f.read(1 << 20): h.update(b)
    return h.hexdigest()


def pesados(c=APP): return sorted(p.relative_to(c).as_posix() for p in c.rglob("*") if p.is_file() and p.suffix in PESADO)
def indice(): return json.loads(INDICE.read_text("utf-8"))["paquetes"]
def base(q): return RAIZ / q.get("en", "app")


def sitio(q, r):
    """Dónde va un archivo del índice. Un índice manipulado no puede sacar nada de app/ ni de las carpetas de FUERA."""
    b, p = base(q).resolve(), (base(q) / r).resolve()
    if b not in {APP.resolve(), *((RAIZ / c).resolve() for c in FUERA.values())} or not p.is_relative_to(b) or p.suffix not in PESADO: sys.exit(f"pesados.json pide una ruta que no vale: {r}")
    return p


def malos(q): return [r for r, h in q["archivos"].items() if not (p := sitio(q, r)).is_file() or huella(p) != h]


def git(*a, **k):
    r = subprocess.run(["git", "-C", str(RAIZ), *a], capture_output=True, **k)
    if r.returncode: sys.exit(f"git {a[0]}: " + r.stderr.decode(errors="replace").strip())
    return r.stdout


def rama(q): return f"refs/heads/{RAMAS}/{q['paquete'].removesuffix('.tar')}"
def subidos(): return {l.split("\t")[1] for l in git("ls-remote", "--heads", "origin", f"{RAMAS}/*").decode().splitlines()}


def revisar():
    mal = {n: m for n, q in indice().items() if (m := malos(q))}
    hay = {c / r for c in [APP, *(RAIZ / f for f in FUERA.values())] for r in pesados(c)}
    sobra = {p.relative_to(RAIZ).as_posix() for p in hay - {base(q) / r for q in indice().values() for r in q["archivos"]}}
    for n, m in mal.items(): print(f"{n}: faltan o no coinciden {len(m)}, p. ej. {m[0]}")
    for r in sorted(sobra): print("no está en pesados.json:", r)
    if mal or sobra: sys.exit("Falta «traer» (si acabas de bajar el repositorio) o «empacar» (si cambiaste una voz o un modelo).")
    print("Todo lo pesado está y coincide.")


def traer(cuales, de):
    ix = indice()
    for n in cuales or ix:
        q = ix[n]
        if not malos(q): print(n, "ya está"); continue
        if de: b = (Path(de) / q["paquete"]).read_bytes()
        else:
            print(f"bajando {q['paquete']} ({q['bytes'] / 1e6:.0f} MB)", flush=True)
            git("fetch", "--no-tags", "origin", rama(q)); b = git("cat-file", "blob", f"FETCH_HEAD:{q['paquete']}")
        if hashlib.sha256(b).hexdigest() != q["sha256"]: sys.exit(f"{q['paquete']}: la huella no coincide; no se toca nada")
        with tarfile.open(fileobj=io.BytesIO(b)) as t:
            for r, h in q["archivos"].items():  # las rutas las decide el índice, no el tar
                x = t.extractfile(r).read()
                if hashlib.sha256(x).hexdigest() != h: sys.exit(f"{r}: la huella no coincide")
                p = sitio(q, r); p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(x)
        print(n, "listo")
    if not cuales: revisar()


def empacar(a):
    a = Path(a); a.mkdir(parents=True, exist_ok=True); grupos = {n: [] for n, _ in PAQUETES}
    for r in pesados():
        n = next((n for n, x in PAQUETES if re.match(x, r)), None)
        if not n: sys.exit(f"{r} no cabe en ningún paquete: añádelo a PAQUETES")
        grupos[n].append(r)
    antes = indice() if INDICE.exists() else {}; ix = {}
    for n, rs in [*grupos.items(), *((n, pesados(RAIZ / c)) for n, c in FUERA.items())]:
        if not rs:
            if n in FUERA and n in antes: ix[n] = antes[n]; print(n, "no está aquí: se deja como estaba")
            continue
        c = RAIZ / FUERA.get(n, "app")
        tmp = a / (n + ".tmp")
        with tarfile.open(tmp, "w", format=tarfile.USTAR_FORMAT) as t:
            for r in rs:  # sin fechas ni dueños: los mismos archivos dan siempre el mismo paquete
                i = tarfile.TarInfo(r); i.size = (c / r).stat().st_size; i.mode = 0o644
                with open(c / r, "rb") as f: t.addfile(i, f)
        h = huella(tmp); fin = a / f"{n}-{h[:12]}.tar"; tmp.replace(fin)
        ix[n] = {"paquete": fin.name, "sha256": h, "bytes": fin.stat().st_size, **({"en": FUERA[n]} if n in FUERA else {}), "archivos": {r: huella(c / r) for r in rs}}
        print(f"{fin.name}: {len(rs)} archivos, {ix[n]['bytes'] / 1e6:.1f} MB")
    INDICE.write_text(json.dumps({"paquetes": ix}, indent=1) + "\n", "utf-8")


def subir(de):
    ya = subidos()
    for q in indice().values():
        n = q["paquete"]
        if rama(q) in ya: print(n, "ya estaba"); continue
        f = Path(de) / n
        if huella(f) != q["sha256"]: sys.exit(f"{f} no es el paquete de pesados.json")
        o = git("hash-object", "-w", str(f.resolve())).decode().strip()
        t = git("mktree", input=f"100644 blob {o}\t{n}\n".encode()).decode().strip()
        c = git("commit-tree", t, "-m", f"Paquete {n}").decode().strip()
        git("push", "origin", f"{c}:{rama(q)}"); print("subido", n, flush=True)


if __name__ == "__main__":
    a = sys.argv[1:]; de = None
    if "--de" in a: i = a.index("--de"); de = a[i + 1]; del a[i:i + 2]
    match a:
        case ["revisar"]: revisar()
        case ["traer", *c]: traer(c, de)
        case ["empacar", c]: empacar(c)
        case ["subir", c]: subir(c)
        case _: sys.exit(__doc__)
