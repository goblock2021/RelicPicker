"""Build relics, effect pools and shop trees from the bundled game parameters."""

import json
import os

from local_data import LocalData
from models import Effect, EffectVariant, CurseEffect, Relic

# Shop configuration
SHOPS = {
    "normal-old": {"root": 49000, "deep": False},
    "normal-new": {"root": 49020, "deep": False},
    "deep-old":  {"root": 49100, "deep": True},
    "deep-new":  {"root": 49300, "deep": True},
}

# Normal pools: same effects across all 3 slots, no curses
NORMAL_POOLS = {100, 200, 300, 110, 210, 310}

# Deep pool types
POOL_A = 2000000      # strong effects, mandatory curse
POOL_B_OLD = 2100000  # weak effects, no curse (old deep shop)
POOL_B_NEW = 2200000  # weak effects, no curse (new deep shop)
CURSE_POOL = 3000000  # curse effects

def is_curse_pool(pool_id: int) -> bool:
    return pool_id == CURSE_POOL

# Which pools belong to each shop
SHOP_POOLS = {
    "normal-old": {100, 200, 300},
    "normal-new": {110, 210, 310},
    "deep-old":   {POOL_A, POOL_B_OLD},
    "deep-new":   {POOL_A, POOL_B_NEW},
}

# Color names
COLORS = {0: "火燃", 1: "水滴", 2: "光耀", 3: "幽静"}


class Loader:
    """Resolve the relationships between relics, shops and effect pools."""

    def __init__(self, ae_names_path: str = None):
        self._effects: list[Effect] = []                 # all effects (may have dup aeIds across pools)
        self._curses: list[CurseEffect] = []             # all curse effects
        self._relics: dict[int, Relic] = {}             # antiqueId -> Relic
        self._ae_names: dict[str, str] = {}             # textId -> name
        self._relic_names: dict[str, str] = {}          # relicId -> name
        self._shop_relics: dict[str, set[int]] = {}      # shop_key -> set of relic IDs

        self._shop_trees: dict[str, list[dict]] = {}

        if ae_names_path is None:
            ae_names_path = os.path.join(
                os.path.dirname(__file__), "names.json")
        self._load_ae_names(ae_names_path)

    # ── Public API ───────────────────────────────────────────────────

    def load_all(self, data: LocalData):
        self._load_relics(data)
        self._filter_relics_by_shops(data)
        self._load_effects(data)

    def _filter_relics_by_shops(self, data: LocalData):
        """Keep only relics that appear in at least one shop ItemTable chain."""
        all_shop_ids = set()
        self._shop_relics.clear()

        def collect(nodes):
            ids = set()
            for n in nodes:
                if n["type"] == "relic":
                    ids.add(n["antique_id"])
                elif n["type"] == "branch":
                    ids.update(collect(n.get("children", [])))
            return ids

        for shop_key in SHOPS:
            chain = self._unfold_chain(SHOPS[shop_key]["root"], data, set())
            self._shop_trees[shop_key] = chain
            ids = collect(chain)
            self._shop_relics[shop_key] = ids
            all_shop_ids.update(ids)

        self._relics = {rid: r for rid, r in self._relics.items() if rid in all_shop_ids}

    def relics_for_shop(self, shop_key: str) -> list[Relic]:
        """Return relics that appear in a specific shop."""
        ids = self._shop_relics.get(shop_key, set())
        return [r for rid, r in self._relics.items() if rid in ids]

    def shops_for_relic(self, relic_id: int) -> list[str]:
        """Return shop keys that contain the given relic."""
        return [sk for sk, ids in self._shop_relics.items() if relic_id in ids]

    # ── Accessors ────────────────────────────────────────────────────

    @property
    def effects(self) -> list[Effect]:
        return self._effects

    @property
    def curses(self) -> list[CurseEffect]:
        return self._curses

    @property
    def relics(self) -> list[Relic]:
        return list(self._relics.values())

    def get_effect(self, ae_id: int, pool_id: int = 0) -> Effect | None:
        for e in self._effects:
            if e.id == ae_id and (pool_id == 0 or e.pool_id == pool_id):
                return e
        return None

    def get_curse(self, ae_id: int) -> CurseEffect | None:
        for c in self._curses:
            if c.id == ae_id:
                return c
        return None

    def get_relic(self, antique_id: int) -> Relic | None:
        return self._relics.get(antique_id)

    def lookup_effect_name(self, ae_id: int) -> str:
        """Look up effect name from ae_names dict directly (no shop filter)."""
        return self._ae_names.get(str(ae_id), "")

    def lookup_relic_name(self, relic_id: int) -> str:
        """Look up relic name from relic_names dict directly (no shop filter)."""
        return self._relic_names.get(str(relic_id), "")

    def get_shop_tree(self, shop_key: str) -> list[dict]:
        return self._shop_trees[shop_key]

    # ── Loading internals ───────────────────────────────────────────

    def _load_ae_names(self, path: str):
        raw = {}
        if os.path.exists(path):
            with open(path, encoding="utf-8") as stream:
                raw = json.load(stream)
        if isinstance(raw, dict):
            self._ae_names = raw.get("attachEffects", {})
            self._relic_names = raw.get("Relics", {})
        else:
            self._ae_names = raw

    def _eff_name(self, text_id: int, fallback: str = "") -> str:
        return self._ae_names.get(str(text_id), fallback or f"效果{text_id}")

    def _load_relics(self, data: LocalData):
        """Load all relics from EquipParamAntique."""
        rows = data.list_param_rows("EquipParamAntique")
        for r in rows:
            row = data.get_param_row("EquipParamAntique", r["index"], vanilla=True)
            f = row["fields"]
            rid = row["row_id"]

            pools = []
            for key in ["attachEffectTableId_1", "attachEffectTableId_2", "attachEffectTableId_3"]:
                v = int(f.get(key, -1))
                if v > 0:
                    pools.append(v)

            curse_pools = []
            for key in ["attachEffectTableId_curse1", "attachEffectTableId_curse2", "attachEffectTableId_curse3"]:
                v = int(f.get(key, -1))
                if v > 0:
                    curse_pools.append(v)

            cn_name = self._relic_names.get(str(rid), "")
            base_name = row["row_name"] or f"Relic{rid}"

            self._relics[rid] = Relic(
                id=rid,
                name=cn_name if cn_name else base_name,
                color=int(f.get("relicColor", -1)),
                pool_ids=pools,
                curse_pool_ids=curse_pools,
                deep=int(f.get("isDeepRelic", 0)) == 1,
                sort_id=int(f.get("sortId", 0)),
            )

    def _load_effects(self, data: LocalData):
        """Load all effects from AttachEffectTableParam pools."""
        needed_pools = set()
        for relic in self._relics.values():
            needed_pools.update(relic.pool_ids)
            needed_pools.update(relic.curse_pool_ids)

        for pool_id in needed_pools:
            self._load_pool(pool_id, data, is_curse=is_curse_pool(pool_id))

    def _resolve_aet_chain(self, ae_id: int, data: LocalData,
                           visited: set | None = None) -> tuple | None:
        """Follow nested AET references to the leaf AttachEffectParam.

        Returns (chain_ids, compat_id, text_id) where chain_ids is the list
        of all ae_ids encountered along the chain (including the starting
        ae_id). Returns None if the chain can't be resolved.
        """
        if visited is None:
            visited = set()
        if ae_id in visited:
            return None  # cycle detected
        visited.add(ae_id)

        # Try AttachEffectParam — if found, this is the leaf
        aep_rows = data.get_param_rows("AttachEffectParam", ae_id, vanilla=True)
        if aep_rows and aep_rows[0]["fields"]:
            aep_f = aep_rows[0]["fields"]
            compat_id = str(aep_f.get("compatibilityId", ae_id))
            text_id = int(aep_f.get("attachTextId", ae_id))
            return ([ae_id], compat_id, text_id)

        # Not an AEP — try as a nested AET
        aet_rows = data.get_param_rows("AttachEffectTableParam", ae_id, vanilla=True)
        if aet_rows:
            for r in aet_rows:
                f = r["fields"]
                next_id = int(f.get("attachEffectId", -1))
                if next_id <= 0:
                    continue
                wt = int(f.get("chanceWeight_dlc", -1))
                if wt == -1:
                    wt = int(f.get("chanceWeight", 0))
                if wt <= 0:
                    continue
                result = self._resolve_aet_chain(next_id, data, visited)
                if result is not None:
                    chain_ids, compat_id, text_id = result
                    return ([ae_id] + chain_ids, compat_id, text_id)

        return None  # can't resolve chain

    def _create_effect_entry(self, ae_id: int, pool_id: int, name: str,
                              compat_id: str, variant, dlc_only: bool,
                              row_index: int, is_curse: bool, weight: int = 0):
        """Create and store an Effect or CurseEffect entry."""
        effect = Effect(
            id=ae_id,
            name=name,
            compat_id=compat_id,
            variant=variant,
            pool_id=pool_id,
            row_index=row_index,
            dlc_only=dlc_only,
            weight=weight,
        )
        if is_curse:
            if not any(c.id == effect.id for c in self._curses):
                self._curses.append(CurseEffect(
                    id=effect.id,
                    name=effect.name,
                    compat_id=effect.compat_id,
                    pool_id=pool_id,
                    row_index=row_index,
                    weight=weight,
                ))
        else:
            self._effects.append(effect)

    def _load_pool(self, pool_id: int, data: LocalData, is_curse: bool = False):
        """Load one AETable pool, recursively expanding nested AET references."""
        rows = data.get_param_rows("AttachEffectTableParam", pool_id, vanilla=True)
        for r in rows:
            f = r["fields"]
            ae_id = int(f.get("attachEffectId", -1))
            if ae_id <= 0:
                continue

            base_wt = int(f.get("chanceWeight", 0))
            dlc_wt = int(f.get("chanceWeight_dlc", -1))
            wt = dlc_wt if dlc_wt != -1 else base_wt
            if wt <= 0:
                continue

            dlc_only = (base_wt == 0 and dlc_wt > 0)

            # Determine effect variant based on pool type (hardcoded)
            if pool_id == POOL_A:
                variant = EffectVariant.CURSED_STRONG
            elif pool_id in (POOL_B_OLD, POOL_B_NEW):
                variant = EffectVariant.CURSED_WEAK
            else:
                variant = EffectVariant.NORMAL

            # Resolve the AET chain to get proper name/compat from the leaf
            chain_result = self._resolve_aet_chain(ae_id, data)
            if chain_result is not None:
                chain_ids, compat_id, text_id = chain_result
                name = self._eff_name(text_id)

                # Create entries for ALL IDs in the chain, associated with
                # the original pool_id. This way any level of the chain
                # (e.g. 707060100 or 7060100) is discoverable in this pool.
                for chain_ae_id in chain_ids:
                    self._create_effect_entry(
                        chain_ae_id, pool_id, name, compat_id,
                        variant, dlc_only, r["row_index"], is_curse, wt,
                    )
            else:
                # Can't resolve chain — fallback to ae_id directly
                name = self._eff_name(ae_id)
                self._create_effect_entry(
                    ae_id, pool_id, name, str(ae_id),
                    variant, dlc_only, r["row_index"], is_curse, wt,
                )

    def _unfold_chain(self, table_id: int, data: LocalData,
                       seen: set) -> list[dict]:
        """Recursively unfold an ItemTableParam chain into leaf nodes."""
        rows = data.get_param_rows("ItemTableParam", table_id, vanilla=True)
        if not rows:
            return []
        result = []
        for r in rows:
            item_id = int(r["fields"]["itemId"])
            if item_id in seen:
                continue
            seen.add(item_id)

            dlc_wt = int(r["fields"].get("chanceWeight_dlc", -1))
            base_wt = int(r["fields"].get("chanceWeight", 0))
            wt = dlc_wt if dlc_wt != -1 else base_wt
            if wt <= 0:
                continue

            if item_id in self._relics:
                result.append({
                    "type": "relic",
                    "antique_id": item_id,
                    "table_id": table_id,
                    "item_id": item_id,
                    "row_index": r["row_index"],
                    "weight": wt,
                })
            else:
                children = self._unfold_chain(item_id, data, seen)
                if children:
                    result.append({
                        "type": "branch",
                        "item_id": item_id,
                        "table_id": table_id,
                        "row_index": r["row_index"],
                        "weight": wt,
                        "children": children,
                    })
        return result
