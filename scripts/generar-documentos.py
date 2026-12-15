"""Genera los PDF de los documentos anexos de la entrega con el mismo estilo del informe.

Fuente: un Markdown por documento en docs/entrega/ (MANUAL_USUARIO.md, MANUAL_IMPLEMENTACION.md,
MANUAL_PROGRAMADOR.md, EVIDENCIAS_PROCESO.md y VALIDACION_BENEFICIARIO.md). Cada PDF se guarda
junto a su Markdown, con portada (datos de docs/entrega/datos.json), índice y marcadores.

    python scripts/generar-documentos.py                       # todos
    python scripts/generar-documentos.py MANUAL_USUARIO        # solo uno
    python scripts/generar-documentos.py --paginas DIR         # además, cada página como PNG

Necesita lo mismo que generar-informe.py (Microsoft Edge y PyMuPDF) y el paquete markdown
(pip install markdown). Antes conviene correr node scripts/actualizar-datos.js.
"""
import argparse
import html
import importlib.util
import re
import shutil
import tempfile
from pathlib import Path

import markdown
import pymupdf

RAIZ = Path(__file__).resolve().parent.parent
ENTREGA = RAIZ / "docs" / "entrega"

# Reutiliza la lectura de datos y la impresión con Edge del informe.
_spec = importlib.util.spec_from_file_location("generar_informe", Path(__file__).with_name("generar-informe.py"))
informe = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(informe)

DOCUMENTOS = {
    "MANUAL_USUARIO": ("Manual de usuario", "Guía para clientes y administradores de la tienda"),
    "MANUAL_IMPLEMENTACION": ("Manual de implementación", "Instalación, configuración y despliegue"),
    "MANUAL_PROGRAMADOR": ("Manual del programador", "Arquitectura, código y mantenimiento"),
    "EVIDENCIAS_PROCESO": ("Evidencias del proceso", "Revisiones de avance y levantamiento de la necesidad"),
    "VALIDACION_BENEFICIARIO": ("Validación con el beneficiario", "Resumen de la validación y mejoras para la versión 2"),
}
MARCA_DATO = re.compile(r"<!--/?d(:[\w.]+)?-->")


def portada(datos, tipo, lema):
    c, e = datos["curso"], datos["equipo"]
    integrantes = "".join(f"<li>{html.escape(n)}</li>" for n in e["integrantes"])
    filas = [
        ("Asignatura", html.escape(c["asignatura"])),
        ("Integrantes", f"<ul>{integrantes}</ul>"),
        ("Grupo", html.escape(e["grupo"])),
        ("Nivel y paralelo", f'{html.escape(c["nivel"])} "{html.escape(c["paralelo"])}"'),
        ("Periodo", html.escape(c["periodo"])),
        ("Docente", html.escape(c["docente"])),
        ("Fecha", html.escape(c["fecha"])),
    ]
    ficha = "".join(f"<tr><th>{t}</th><td>{v}</td></tr>" for t, v in filas)
    return f"""<div class="portada">
  <div class="institucion">
    <div class="u">{html.escape(c["universidad"])}</div>
    <div class="f">{html.escape(c["facultad"])}</div>
    <div class="c">Carrera de {html.escape(c["carrera"])}</div>
  </div>
  <div class="centro">
    <img class="icono" src="tienda/icono-512.png" alt="Ícono de la aplicación">
    <div class="tipo">{html.escape(tipo)}</div>
    <h1>Mano Poderosa</h1>
    <div class="lema">{html.escape(lema)}</div>
  </div>
  <table class="ficha">{ficha}</table>
</div>"""


def cuerpo_html(nombre):
    fuente = (ENTREGA / f"{nombre}.md").read_text(encoding="utf-8")
    fuente = MARCA_DATO.sub("", fuente)
    fuente = re.sub(r"\A#\s.*\n", "", fuente)  # el título va en la portada
    cuerpo = markdown.markdown(fuente, extensions=["tables", "fenced_code", "md_in_html", "sane_lists"])
    cuerpo = re.sub(r"<table>", '<table class="datos">', cuerpo)
    # Tablas de dos columnas sin títulos (| | |): se quita la fila de encabezado vacía
    cuerpo = re.sub(r"<thead>\s*<tr>\s*(?:<th[^>]*>\s*</th>\s*)+</tr>\s*</thead>", "", cuerpo)
    # Los diagramas del informe se insertan en línea, como en el informe, para que usen sus fuentes
    cuerpo = re.sub(
        r'<img src="informe/([\w-]+)\.svg"[^>]*>',
        lambda m: (ENTREGA / "informe" / f"{m.group(1)}.svg").read_text(encoding="utf-8"),
        cuerpo,
    )
    # Enlaces a otros Markdown de la entrega: en el PDF se citan por su nombre de archivo
    cuerpo = re.sub(r'<a href="(?!https?:)[^"]*">(.*?)</a>', r"\1", cuerpo)
    titulos = []

    def numerar(m):
        texto = re.sub(r"<[^>]+>", "", m.group(1)).strip()
        titulos.append(html.unescape(texto))
        return f'<h2 id="t{len(titulos)}">{m.group(1)}</h2>'

    cuerpo = re.sub(r"<h2>(.*?)</h2>", numerar, cuerpo, flags=re.S)
    return cuerpo, titulos


def armar(datos, nombre, paginas):
    tipo, lema = DOCUMENTOS[nombre]
    cuerpo, titulos = cuerpo_html(nombre)
    indice = "".join(
        f'<li><span class="titulo">{html.escape(t)}</span><span class="puntos"></span>'
        f'<span class="pagina">{paginas.get(t, "00")}</span></li>'
        for t in titulos
    )
    pie = f"Mano Poderosa · {tipo}".replace('"', "'")
    documento = f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>Mano Poderosa — {html.escape(tipo)}</title>
<link rel="stylesheet" href="informe/estilos.css">
<style>@page {{ @bottom-left {{ content: "{pie}"; }} }}</style>
</head><body class="anexo">
{portada(datos, tipo, lema)}
<div class="indices"><h2 id="indice">Índice</h2><ul class="toc">{indice}</ul></div>
<section>
{cuerpo}
</section>
</body></html>"""
    return documento, titulos


def ubicar(pdf, titulos):
    """Página (1 = portada) de la última aparición de cada título."""
    paginas = {}
    with pymupdf.open(pdf) as doc:
        for numero, pagina in enumerate(doc, 1):
            lineas = {re.sub(r"\s+", " ", l).strip() for l in pagina.get_text().splitlines()}
            for t in titulos:
                if t in lineas:
                    paginas[t] = numero
        total = doc.page_count
    faltan = [t for t in titulos if t not in paginas]
    if faltan:
        print("  Aviso: no se encontró la página de", ", ".join(faltan))
    return {k: str(v) for k, v in paginas.items()}, total


def generar(datos, edge, nombre, carpeta_paginas=None):
    tipo, _ = DOCUMENTOS[nombre]
    salida = ENTREGA / f"{nombre}.pdf"
    html_archivo = ENTREGA / f"_generado-{nombre}.html"
    with tempfile.TemporaryDirectory() as temporal:
        pdf = Path(temporal) / "documento.pdf"
        paginas, total = {}, 0
        try:
            for _ in range(4):
                documento, titulos = armar(datos, nombre, paginas)
                html_archivo.write_text(documento, encoding="utf-8")
                informe.imprimir(edge, html_archivo, pdf)
                nuevas, total = ubicar(pdf, titulos)
                if nuevas == paginas:
                    break
                paginas = nuevas
        finally:
            html_archivo.unlink(missing_ok=True)
        with pymupdf.open(pdf) as doc:
            marcadores = [[1, "Portada", 1], [1, "Índice", 2]]
            marcadores += [[1, t, int(paginas[t])] for t in titulos if t in paginas]
            doc.set_toc(marcadores)
            doc.set_metadata({
                "title": f"Mano Poderosa — {tipo}",
                "subject": "Aplicaciones Móviles Híbridas",
                "creator": "scripts/generar-documentos.py (Microsoft Edge y PyMuPDF)",
                "producer": "PyMuPDF",
            })
            doc.save(salida, garbage=3, deflate=True)
    if carpeta_paginas:
        destino = Path(carpeta_paginas) / nombre
        shutil.rmtree(destino, ignore_errors=True)
        destino.mkdir(parents=True)
        with pymupdf.open(salida) as doc:
            for i, pagina in enumerate(doc, 1):
                pagina.get_pixmap(dpi=80).save(destino / f"pagina-{i:02d}.png")
    print(f"{salida.relative_to(RAIZ)}: {total} páginas, {salida.stat().st_size // 1024} KB")


def principal():
    argumentos = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    argumentos.add_argument("documentos", nargs="*", help=f"por defecto, todos: {', '.join(DOCUMENTOS)}")
    argumentos.add_argument("--paginas", help="carpeta donde dejar cada página como PNG")
    opciones = argumentos.parse_args()
    desconocidos = [d for d in opciones.documentos if d not in DOCUMENTOS]
    if desconocidos:
        argumentos.error(f"documento desconocido: {', '.join(desconocidos)}")
    datos = informe.leer_datos()
    edge = informe.buscar_edge()
    for nombre in opciones.documentos or DOCUMENTOS:
        generar(datos, edge, nombre, opciones.paginas)


if __name__ == "__main__":
    principal()
