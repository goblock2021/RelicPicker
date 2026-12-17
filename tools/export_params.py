"""Rebuild the bundled 1.03.5 snapshot from Smithbox's vanilla bank.

Maintainers only: install grpcio-tools and open the Nightreign project in
Smithbox with its Param Editor loaded. Use a Smithbox source checkout for
the matching Soapstone .proto files. Run from the RelicPicker repository:

    python tools/export_params.py "Game/regulation.bin" "../Smithbox"

Only the columns used by RelicPicker are exported. The two pinned SHA-256
values identify the archived 1.03.5 (10350000) game file and the matching
uncompressed JSON, including field order, row IDs and all duplicate rows.
Revalidate both independently when adding another game version.
"""

import argparse
import gzip
import hashlib
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import grpc
from grpc_tools import protoc


REGULATION_SHA256 = "876a3ca279a4561d0c69f81fe5e510c75c59ab9a8a201694f8cf4a42c91e0268"
SNAPSHOT_SHA256 = "b838e960eb898bb6efcc26d369a7ee4af6cd1f10de165e139419ba9ac3aff495"
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "params.json.gz"
COLUMNS = {
    "AttachEffectParam": ["compatibilityId", "attachTextId"],
    "AttachEffectTableParam": ["attachEffectId", "chanceWeight", "chanceWeight_dlc"],
    "EquipParamAntique": [
        "relicColor", "isDeepRelic", "sortId",
        "attachEffectTableId_1", "attachEffectTableId_2", "attachEffectTableId_3",
        "attachEffectTableId_curse1", "attachEffectTableId_curse2", "attachEffectTableId_curse3",
    ],
    "ItemTableParam": ["itemId", "chanceWeight"],
}


def export_tables(proto: Path, build: str) -> dict:
    result = protoc.main([
        "protoc", f"-I{proto}", f"--python_out={build}", f"--grpc_python_out={build}",
        "common.proto", "internal.proto", "soapstone.proto",
    ])
    if result:
        raise SystemExit("Could not compile Soapstone definitions.")
    sys.path.insert(0, build)
    from internal_pb2 import GetParamRowsRequest, ListParamRowsRequest
    from soapstone_pb2_grpc import SoapstoneStub

    tables = {}
    with grpc.insecure_channel("127.0.0.1:22720") as channel:
        stub = SoapstoneStub(channel)
        for name, fields in COLUMNS.items():
            request = ListParamRowsRequest(param_name=name, vanilla=True)
            summaries = stub.ListParamRows(request, timeout=15).rows
            rows = [None] * len(summaries)
            for row_id in dict.fromkeys(row.id for row in summaries):
                query = GetParamRowsRequest(param_name=name, row_id=row_id, vanilla=True)
                for row in stub.GetParamRows(query, timeout=15).rows:
                    i = row.row_index
                    if not 0 <= i < len(rows) or rows[i] is not None:
                        raise ValueError(f"Invalid or duplicate {name} index {i}")
                    if summaries[i].index != i or summaries[i].id != row.row_id or row.row_id != row_id:
                        raise ValueError(f"Inconsistent {name} row at index {i}")
                    values = {v.internal_name: v.value for v in row.values}
                    rows[i] = [row_id, *(int(values[key]) for key in fields)]
            if not rows or None in rows:
                raise ValueError(f"Incomplete vanilla bank for {name}")
            tables[name] = {"fields": fields, "rows": rows}
            print(name, len(rows))
    return tables


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("regulation", type=Path)
    parser.add_argument("smithbox_source", type=Path)
    parser.add_argument("--check", action="store_true", help="compare against the bundled snapshot without writing")
    args = parser.parse_args()
    digest = hashlib.sha256(args.regulation.read_bytes()).hexdigest()
    if digest != REGULATION_SHA256:
        parser.error(f"Unexpected regulation.bin SHA-256 {digest}")
    proto = args.smithbox_source / "src" / "Andre" / "SoapstoneLib" / "Proto"
    with TemporaryDirectory() as build:
        tables = export_tables(proto, build)
    snapshot = {"version": "1.03.5", "regulation_version": 10350000,
                "regulation_sha256": digest, "tables": tables}
    payload = json.dumps(snapshot, separators=(",", ":")).encode()
    checksum = hashlib.sha256(payload).hexdigest()
    if checksum != SNAPSHOT_SHA256:
        parser.error(f"Unexpected vanilla data SHA-256 {checksum}")
    if args.check:
        if gzip.decompress(OUTPUT.read_bytes()) != payload:
            parser.error("Bundled snapshot differs from the verified vanilla bank.")
    else:
        OUTPUT.parent.mkdir(exist_ok=True)
        with TemporaryDirectory(dir=OUTPUT.parent) as staging:
            temp = Path(staging) / OUTPUT.name
            temp.write_bytes(gzip.compress(payload, compresslevel=9, mtime=0))
            temp.replace(OUTPUT)
    print(f"Verified 1.03.5 snapshot {checksum}")


if __name__ == "__main__":
    main()
