"""Package public postal addresses as versioned, offline-searchable assets."""

import gzip
import hashlib
import io
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import urllib.request
import zipfile
from contextlib import closing


SOURCE = (
    "https://files.pythonhosted.org/packages/99/6f/"
    "d107a54d6ebe990f52904de64c40827b23e96d53f7ca0d9d8d21c17b4cfa/"
    "cepx_data-0.1.2-py3-none-any.whl"
)
SHA256 = "e133de20591b05562fc71cdc9974bebcce6db3028d3dfb129363e99dcfe15efc"
DATABASE = "cepx_data/data/cepx.sqlite"
QUERY = """
    SELECT ceps.cep, streets.nome, neighborhoods.nome, cities.nome, states.sigla
    FROM ceps
    JOIN streets ON streets.id = ceps.street_id
    JOIN neighborhoods ON neighborhoods.id = ceps.neigh_id
    JOIN cities ON cities.id = ceps.city_id
    JOIN states ON states.id = ceps.uf_id
    WHERE ceps.cep >= ? AND ceps.cep < ?
    ORDER BY ceps.cep
"""


def build(output, archive):
    if hashlib.sha256(archive).hexdigest() != SHA256:
        raise ValueError("O pacote público de CEP mudou ou está incompleto.")
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        database = Path(temporary) / "ceps.sqlite"
        with zipfile.ZipFile(io.BytesIO(archive)) as wheel:
            database.write_bytes(wheel.read(DATABASE))
        with closing(sqlite3.connect(database)) as connection:
            total = 0
            for region in range(10):
                start = region * 10_000_000
                rows = connection.execute(QUERY, (start, start + 10_000_000)).fetchall()
                total += len(rows)
                data = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
                (output / f"{region}.json.gz").write_bytes(gzip.compress(data, mtime=0))
    if total < 1_000_000:
        raise ValueError("A cobertura da base gerada está incompleta.")
    print(f"Base CEP Aberto 0.1.2: {total} CEPs, distribuídos sob ODbL 1.0")


if __name__ == "__main__":
    if len(sys.argv) == 3:
        source = Path(sys.argv[2]).read_bytes()
    else:
        with urllib.request.urlopen(SOURCE, timeout=60) as response:
            source = response.read()
    build(Path(sys.argv[1]) / "cep-aberto-0.1.2", source)
