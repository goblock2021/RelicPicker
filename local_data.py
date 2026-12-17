"""Read the bundled Nightreign parameter columns in their original row order."""

import gzip
import json
from pathlib import Path


class LocalData:
    """One immutable vanilla snapshot, shared by browsing and apply previews."""

    def __init__(self):
        path = Path(__file__).with_name("data") / "params.json.gz"
        with gzip.open(path, "rt", encoding="utf-8") as stream:
            data = json.load(stream)
        self.version = data["version"]
        self.regulation_version = data["regulation_version"]
        self.regulation_sha256 = data["regulation_sha256"]
        self._tables = data["tables"]
        self._indices = {}
        for name, table in self._tables.items():
            index = {}
            for position, row in enumerate(table["rows"]):
                # Shop and effect pools use the same ID for all choices.
                index.setdefault(row[0], []).append(position)
            self._indices[name] = index

    def list_param_rows(self, param_name: str, vanilla: bool = True) -> list[dict]:
        rows = self._tables[param_name]["rows"]
        return [{"id": row[0], "name": "", "index": i} for i, row in enumerate(rows)]

    def get_param_row(self, param_name: str, row_index: int, vanilla: bool = True) -> dict:
        table = self._tables[param_name]
        if row_index < 0:
            raise IndexError(row_index)
        row = table["rows"][row_index]
        return {
            "param_name": param_name,
            "row_id": row[0],
            "row_index": row_index,
            "row_name": "",
            "fields": dict(zip(table["fields"], row[1:], strict=True)),
        }

    def get_param_rows(self, param_name: str, row_id: int, vanilla: bool = True) -> list[dict]:
        positions = self._indices[param_name].get(row_id, ())
        return [self.get_param_row(param_name, i) for i in positions]
