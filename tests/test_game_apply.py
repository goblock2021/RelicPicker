"""Exercise the public apply entry point on isolated in-memory parameter tables."""

from contextlib import nullcontext
from struct import pack_into, unpack_from
from unittest import TestCase
from unittest.mock import Mock, patch

import game_apply


class ApplyTests(TestCase):
    def setUp(self):
        self.image = bytearray(2048)
        self.tables = {"ItemTableParam": 0, "AttachEffectTableParam": 1024}
        self.path = [{"table_id": 49000, "item_id": 42}]
        self.targets = {100: [8, 10], 3000000: [11]}
        rows = {}
        for table, ids in [
            ("ItemTableParam", [(49000, 41), (49000, 42)]),
            ("AttachEffectTableParam", [(100, 10), (100, 11), (100, 12), (3000000, 13)]),
        ]:
            base = self.tables[table]
            pack_into("<I", self.image, base + 10, len(ids))
            for i, (group, ident) in enumerate(ids):
                offset = 256 + i * 40
                pack_into("<i4xQ8x", self.image, base + 64 + i * 24, group, offset)
                if base:
                    pack_into("<iHh", self.image, base + offset + 4, ident, 25, 100)
                    fields = {"attachEffectId": ident}
                else:
                    pack_into("<iHBB", self.image, base + offset + 8, ident, 20, 7, 4)
                    fields = {"itemId": ident}
                rows.setdefault((table, group), []).append({"row_index": i + 8, "fields": fields})
        self.data = Mock()
        self.data.get_param_rows.side_effect = lambda name, group: rows[name, group]

    def write(self, offset, value):
        self.image[offset:offset + len(value)] = value

    def apply(self, write):
        def read(offset, size):
            return bytes(self.image[offset:offset + size])

        game = nullcontext((lambda: self.tables, read, write))
        with patch.object(game_apply, "_open_game", return_value=game):
            game_apply.apply_relic(self.data, self.path, self.targets)

    def test_multiple_targets_and_repeat_application(self):
        self.apply(self.write)
        for offset in (264, 304):
            self.assertEqual(unpack_from("<iHBB", self.image, offset), (42, 1, 7, 4))
        for i, weight in enumerate([1, 0, 1, 1]):
            self.assertEqual(unpack_from("<Hh", self.image, 1288 + i * 40), (weight, -1))
        self.path[0]["item_id"] = 41
        self.targets[100] = [9]
        self.apply(self.write)
        self.assertEqual(unpack_from("<iHBB", self.image, 264), (41, 1, 7, 4))
        for i, weight in enumerate([0, 1, 0, 1]):
            self.assertEqual(unpack_from("<Hh", self.image, 1288 + i * 40), (weight, -1))

    def test_wrong_effect_id_aborts_before_shop_write(self):
        pack_into("<i", self.image, 1284, 11)
        write = Mock()
        with self.assertRaises(RuntimeError):
            self.apply(write)
        write.assert_not_called()

    def test_error_after_partial_write_recovers_both_tables(self):
        original = self.image.copy()

        def partial(offset, value):
            if offset == 1328 and value[-1] == 255:
                self.write(offset, value[:2])
                raise OSError("write failed")
            self.write(offset, value)

        with self.assertRaises(OSError):
            self.apply(partial)
        self.assertEqual(self.image, original)

    def test_silent_failure_is_reported_and_reverted(self):
        original = self.image.copy()

        def silent(offset, value):
            if offset != 1408:
                self.write(offset, value)

        with self.assertRaises(RuntimeError):
            self.apply(silent)
        self.assertEqual(self.image, original)
