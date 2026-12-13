"""Reduce el peso de los PNG de una carpeta (o de archivos sueltos) sin cambiar su tamaño.

Pasa cada imagen a una paleta de 256 colores: en capturas de interfaz no se nota y el
archivo baja a menos de la mitad. Necesita Pillow. Uso:

    python scripts/optimizar-png.py docs/entrega/capturas
"""
import sys
from pathlib import Path

from PIL import Image


def optimizar(archivo: Path) -> tuple[int, int]:
    antes = archivo.stat().st_size
    with Image.open(archivo) as original:
        if original.mode == "P":
            return antes, antes
        imagen = original.convert("RGB").quantize(256, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    temporal = archivo.with_suffix(".tmp")
    imagen.save(temporal, "PNG", optimize=True)
    if temporal.stat().st_size < antes:
        temporal.replace(archivo)
    else:
        temporal.unlink()
    return antes, archivo.stat().st_size


archivos = []
for argumento in sys.argv[1:]:
    ruta = Path(argumento)
    archivos += sorted(ruta.glob("*.png")) if ruta.is_dir() else [ruta]
pesos = [optimizar(archivo) for archivo in archivos]
print(f"{len(pesos)} imágenes: {sum(a for a, _ in pesos) // 1024} KB -> {sum(d for _, d in pesos) // 1024} KB")
