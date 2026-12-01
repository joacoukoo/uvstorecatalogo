#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Termina todas las ofertas: precio = precio_orig, oferta = False, quita precio_orig.

Lo ejecuta .github/workflows/fin-ofertas.yml el 1 dic 2026 a las 12:00 (Guatemala).
Por seguridad no hace nada antes de esa hora ni después de 2026 (el cron de GitHub es anual),
salvo que se pase --force.
"""
import json, sys
from datetime import datetime, timezone
from pathlib import Path

FIN = datetime(2026, 12, 1, 18, 0, tzinfo=timezone.utc)  # 12:00 hora Guatemala
now = datetime.now(timezone.utc)
if "--force" not in sys.argv and (now < FIN or now.year != 2026):
    print(f"Fuera de la ventana ({now.isoformat()}); no se cambia nada.")
    sys.exit(0)

# Precios normales que no están en precio_orig (p. ej. versión Deluxe)
OVERRIDES = {
    "spider-man-integrated-suit-2": {"precio_d": "4500"},
}

path = Path(__file__).resolve().parent.parent / "productos.json"
data = json.loads(path.read_text(encoding="utf-8"))
n = 0
for cat in data.values():
    for p in cat.get("products", []):
        if not p.get("oferta"):
            continue
        if p.get("precio_orig"):
            p["precio"] = p["precio_orig"]
        p.pop("precio_orig", None)
        p.update(OVERRIDES.get(p.get("id"), {}))
        p["oferta"] = False
        n += 1
        print(f"- {p.get('n')}: Q{p.get('precio')}")

if n:
    # Mismo formato que guarda el admin: indent 2, UTF-8, sin salto final, LF
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=2))
print(f"{n} productos vuelven a precio normal.")
