import logging
import sys

logging.disable(logging.CRITICAL)

from rapidocr import RapidOCR

engine = RapidOCR()


def texto(caminho):
    result = engine(caminho)
    partes = getattr(result, "txts", None) or []
    return " ".join(str(p) for p in partes if p).strip()


def responder(caminho):
    try:
        print(texto(caminho), flush=True)
    except Exception:
        print("", flush=True)


if len(sys.argv) > 1:
    responder(sys.argv[1])
else:
    for linha in sys.stdin:
        caminho = linha.strip().strip('"')
        if caminho:
            responder(caminho)
