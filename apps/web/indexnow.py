"""Notify IndexNow of verified new URLs or specific updated pages on the public site."""
import json
import re
import subprocess
import sys
from pathlib import Path

from check_site import ORIGIN, get, paths

if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] != ORIGIN:
        raise SystemExit("Indica el origen público y rutas verificadas, o --initial para el primer envío.")
    public = paths("/sitemap.xml", {})
    changed = public if sys.argv[2:] == ["--initial"] else list(dict.fromkeys(sys.argv[2:]))
    if not 1 <= len(changed) <= 10000 or set(changed) - set(public):
        raise ValueError("Enviar solo páginas canónicas del mapa de sitio activo")
    keyfiles = [p for p in Path(__file__).with_name("public").glob("*.txt") if re.fullmatch("[a-f0-9]{32}", p.stem)]
    if len(keyfiles) != 1:
        raise SystemExit("Configura un único archivo <clave>.txt de IndexNow en apps/web/public antes de notificar.")
    keyfile = keyfiles[0]
    key = keyfile.stem
    if get("/" + keyfile.name).decode().strip() != key:
        raise ValueError("No se pudo comprobar la clave pública de IndexNow")
    payload = {"host": "miracalle.mx", "key": key, "urlList": [ORIGIN + path for path in changed]}
    response = subprocess.run(["curl", "-sS", "--max-time", "30", "-H", "Content-Type: application/json; charset=utf-8",
                               "--data-binary", "@-", "-w", "%{http_code}", "https://api.indexnow.org/indexnow"],
                              input=json.dumps(payload).encode(), check=True, stdout=subprocess.PIPE)
    status = response.stdout[-3:].decode()
    print("IndexNow", status, len(changed), "URLs")
    if status not in {"200", "202"}:
        raise SystemExit("IndexNow no confirmó la recepción")
