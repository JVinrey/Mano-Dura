"""Genera docs/entrega/Informe_Final_Mano_Poderosa.pdf con Microsoft Edge sin ventana.

Fuente: docs/entrega/informe/plantilla.html, estilos.css y los .svg de esa carpeta.
Datos: docs/entrega/datos.json (cifras, estado, integrantes, enlaces). Para cambiar
algo del equipo o una cifra se edita solo el JSON y se vuelve a ejecutar:

    python scripts/generar-informe.py                  # genera el PDF
    python scripts/generar-informe.py --paginas DIR    # además, cada página como PNG

Necesita Python 3.10 o posterior, PyMuPDF (pip install pymupdf) y Microsoft Edge
(o la ruta de otro Chromium en EDGE_PATH). Imprime dos o tres veces: la primera para
saber en qué página quedó cada título y las siguientes para escribir esos números en
el índice. Al final agrega los marcadores del PDF.
"""
import argparse
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import pymupdf

RAIZ = Path(__file__).resolve().parent.parent
CARPETA = RAIZ / "docs" / "entrega" / "informe"
SALIDA = RAIZ / "docs" / "entrega" / "Informe_Final_Mano_Poderosa.pdf"
RUTAS_EDGE = [
    os.environ.get("EDGE_PATH"),
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/usr/bin/microsoft-edge",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
]
COMPLETAR = re.compile(r"\[COMPLETAR:[^\]]*\]")
ESTADOS = {"si": ("Sí", "si"), "no": ("No", "no"), "parcial": ("Parcial", "parcial"), "equipo": ("Equipo", "parcial")}


# ---------------------------------------------------------------- datos

def leer_datos():
    datos = json.loads((RAIZ / "docs" / "entrega" / "datos.json").read_text(encoding="utf-8"))
    integrados = [e for e in datos["endpoints"] if e["estado"] == "integrado"]
    datos["derivados"] = {
        "endpointsIntegrados": len(integrados),
        "endpointsEnIntegracion": len(datos["endpoints"]) - len(integrados),
        "endpointsTotal": len(datos["endpoints"]),
        "integrantes": ", ".join(datos["equipo"]["integrantes"]),
    }
    return datos


def valor(datos, clave):
    actual = datos
    for parte in clave.split("."):
        if not isinstance(actual, dict) or parte not in actual:
            raise KeyError(f'La clave "{clave}" no está en datos.json')
        actual = actual[parte]
    return actual


def texto(datos, crudo):
    """Escapa, expande {clave} y resalta lo que falta completar."""
    crudo = re.sub(r"\{([\w.]+)\}", lambda m: str(valor(datos, m.group(1))), str(crudo))
    return COMPLETAR.sub(lambda m: f'<span class="completar">{m.group(0)}</span>', html.escape(crudo, quote=False))


def resumen_newman(datos):
    lineas = (RAIZ / valor(datos, "evidencias.newman")).read_text(encoding="utf-8").splitlines()
    inicio = next(i for i, l in enumerate(lineas) if l.startswith("┌"))
    return html.escape("\n".join(lineas[inicio:]).rstrip())


def tabla(datos, nombre):
    if nombre == "endpoints":
        filas = []
        for i, e in enumerate(datos["endpoints"], 1):
            extra = "" if e["estado"] == "integrado" else f' <span class="estado parcial">{html.escape(e["estado"])}</span>'
            filas.append(
                f'<tr><td class="num">{i}</td><td class="cod">{e["metodo"]}</td><td class="cod">{html.escape(e["ruta"])}</td>'
                f'<td>{html.escape(e["rol"])}</td><td>{html.escape(e["proposito"])}{extra}</td></tr>'
            )
        return "\n".join(filas)
    if nombre == "verificacion":
        filas = []
        for v in datos["verificacion"]:
            rotulo, clase = ESTADOS[v["estado"]]
            filas.append(
                f'<tr><td class="num">{v["n"]}</td><td>{texto(datos, v["punto"])}</td>'
                f'<td><span class="estado {clase}">{rotulo}</span></td><td>{texto(datos, v["detalle"])}</td></tr>'
            )
        return "\n".join(filas)
    if nombre == "aportes":
        return "\n".join(
            f'<tr><td>{texto(datos, a["integrante"])}</td><td>{texto(datos, a["aporte"])}</td></tr>' for a in datos["equipo"]["aportes"]
        )
    raise KeyError(f"Tabla desconocida: {nombre}")


# ---------------------------------------------------------------- HTML

def armar_html(datos, paginas):
    fuente = (CARPETA / "plantilla.html").read_text(encoding="utf-8")
    fuente = re.sub(r"<!--.*?-->", "", fuente, flags=re.S)

    def reemplazar(m):
        tipo, _, nombre = m.group(1).rpartition(":")
        if tipo == "lista":
            return "".join(f"<li>{texto(datos, x)}</li>" for x in valor(datos, nombre))
        if tipo == "tabla":
            return tabla(datos, nombre)
        if tipo == "svg":
            return (CARPETA / f"{nombre}.svg").read_text(encoding="utf-8")
        if nombre == "newman":
            return resumen_newman(datos)
        if nombre in ("indice", "indice-figuras"):
            return m.group(0)  # después de numerar las figuras
        return texto(datos, valor(datos, nombre))

    cuerpo = re.sub(r"\{\{([\w.:-]+)\}\}", reemplazar, fuente)

    figuras = []

    def numerar(m):
        figuras.append(re.sub(r"<[^>]+>", "", m.group(1)).strip())
        n = len(figuras)
        return f'<figcaption id="fig-{n}"><b>Figura {n}.</b> {m.group(1)}</figcaption>'

    cuerpo = re.sub(r"<figcaption>(.*?)</figcaption>", numerar, cuerpo, flags=re.S)
    titulos = [
        (id_, re.sub(r"<[^>]+>", " ", t).split(None, 1)[0] + " " + re.sub(r"<span class=\"num\">.*?</span>", "", t).strip(),
         re.sub(r"<span class=\"num\">.*?</span>", "", t).strip())
        for id_, t in re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', cuerpo)
        if not id_.startswith("indice")
    ]

    def entrada(titulo, clave, clase=""):
        pagina = paginas.get(clave, "00")
        return (f'<li class="{clase}"><span class="titulo">{titulo}</span><span class="puntos"></span>'
                f'<span class="pagina">{pagina}</span></li>')

    indice = "".join(entrada(html.escape(completo), f"h:{solo}") for _, completo, solo in titulos)
    indice_figuras = "".join(entrada(f"Figura {i}. {html.escape(t)}", f"f:{i}") for i, t in enumerate(figuras, 1))
    cuerpo = cuerpo.replace("{{indice}}", indice).replace("{{indice-figuras}}", indice_figuras)
    return cuerpo, [solo for _, _, solo in titulos], figuras


# ---------------------------------------------------------------- PDF

def buscar_edge():
    for ruta in RUTAS_EDGE:
        if ruta and Path(ruta).exists():
            return ruta
    sys.exit("No se encontró Microsoft Edge. Indica su ruta con EDGE_PATH.")


def imprimir(edge, html_archivo, pdf):
    with tempfile.TemporaryDirectory() as perfil:
        subprocess.run(
            [edge, "--headless", "--disable-gpu", "--no-first-run", "--no-pdf-header-footer",
             f"--user-data-dir={perfil}", "--virtual-time-budget=15000", "--run-all-compositor-stages-before-draw",
             f"--print-to-pdf={pdf}", html_archivo.as_uri()],
            check=True, capture_output=True, timeout=180,
        )


def ubicar(pdf, titulos, figuras):
    """Página (1 = portada) de la última aparición de cada título y pie de figura."""
    paginas = {}
    with pymupdf.open(pdf) as doc:
        for numero, pagina in enumerate(doc, 1):
            lineas = [re.sub(r"\s+", " ", l).strip() for l in pagina.get_text().splitlines()]
            for titulo in titulos:
                if any(l == titulo or re.fullmatch(r"[\dA-B]+\.\s?" + re.escape(titulo), l) for l in lineas):
                    paginas[f"h:{titulo}"] = numero
            for i, _ in enumerate(figuras, 1):
                if any(l.startswith(f"Figura {i}. ") or l == f"Figura {i}." for l in lineas):
                    paginas[f"f:{i}"] = numero
        total = doc.page_count
    faltan = [t for t in titulos if f"h:{t}" not in paginas] + [f"Figura {i}" for i in range(1, len(figuras) + 1) if f"f:{i}" not in paginas]
    if faltan:
        print("Aviso: no se encontró la página de", ", ".join(faltan))
    return {k: str(v) for k, v in paginas.items()}, total


def terminar(pdf_temporal, titulos, figuras, paginas):
    with pymupdf.open(pdf_temporal) as doc:
        marcadores = [[1, "Portada", 1], [1, "Índice", 2]]
        marcadores += [[1, t, int(paginas[f"h:{t}"])] for t in titulos if f"h:{t}" in paginas]
        doc.set_toc(marcadores)
        doc.set_metadata({
            "title": "Mano Poderosa — Informe del proyecto final",
            "subject": "Aplicaciones Móviles Híbridas",
            "creator": "scripts/generar-informe.py (Microsoft Edge y PyMuPDF)",
            "producer": "PyMuPDF",
        })
        doc.save(SALIDA, garbage=3, deflate=True)


def principal():
    argumentos = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    argumentos.add_argument("--paginas", help="carpeta donde dejar cada página como PNG")
    opciones = argumentos.parse_args()

    datos = leer_datos()
    edge = buscar_edge()
    html_archivo = CARPETA / "_generado.html"
    with tempfile.TemporaryDirectory() as temporal:
        pdf = Path(temporal) / "informe.pdf"
        paginas = {}
        try:
            for vuelta in range(1, 5):
                cuerpo, titulos, figuras = armar_html(datos, paginas)
                html_archivo.write_text(cuerpo, encoding="utf-8")
                imprimir(edge, html_archivo, pdf)
                nuevas, total = ubicar(pdf, titulos, figuras)
                print(f"Vuelta {vuelta}: {total} páginas")
                if nuevas == paginas:
                    break
                paginas = nuevas
            else:
                print("Aviso: los números del índice no se estabilizaron")
        finally:
            html_archivo.unlink(missing_ok=True)
        terminar(pdf, titulos, figuras, paginas)

    if opciones.paginas:
        destino = Path(opciones.paginas)
        shutil.rmtree(destino, ignore_errors=True)
        destino.mkdir(parents=True)
        with pymupdf.open(SALIDA) as doc:
            for i, pagina in enumerate(doc, 1):
                pagina.get_pixmap(dpi=110).save(destino / f"pagina-{i:02d}.png")
    print(f"{SALIDA.relative_to(RAIZ)}: {total} páginas, {SALIDA.stat().st_size // 1024} KB")


if __name__ == "__main__":
    principal()
