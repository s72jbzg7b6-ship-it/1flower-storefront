"""Offline safeguards for the public Pages export. Run with python3 -B."""
import json
import unittest
from unittest.mock import patch
from tempfile import TemporaryDirectory
from pathlib import Path
import showcase


class PublicArchive(unittest.TestCase):
    def setUp(self):
        self.view = json.loads(showcase.SNAPSHOT.read_bytes())
        self.products = {str(p['id']) for p in json.loads(showcase.CORE.read_bytes())}

    def test_existing_snapshot(self):
        showcase.validate(self.view, self.view, self.products)

    def test_private_fields_never_reach_disk(self):
        # Use a fake response and an isolated copy of the last known good file.
        with TemporaryDirectory() as temp:
            path = Path(temp) / 'showcase.json'
            original = showcase.SNAPSHOT.read_bytes()
            path.write_bytes(original)
            data = self.view
            data['branding']['en']['private_field'] = 'excluded'
            with patch.object(showcase, 'SNAPSHOT', path), patch.object(showcase, 'urlopen') as opener:
                response = opener.return_value.__enter__.return_value
                response.url = showcase.PUBLIC
                response.headers.get_content_type.return_value = 'application/json'
                response.read.return_value = json.dumps(data).encode()
                with self.assertRaises(ValueError):
                    showcase.main()
                self.assertEqual(path.read_bytes(), original)

    def test_public_fields_have_expected_types(self):
        row = next(iter(self.view['changes'].values()))
        for obj, change in (
            (self.view['branding'], {'internal': 'excluded'}),
            (self.view['branding']['pricing'], {'internal': 'excluded'}),
            (self.view['points'][0], {'map': 'https://other.invalid/maps/'}),
            (self.view['points'][0], {'org': 'unknown'}),
            (row, {'parts': [{'internal': 1}]}),
            (row, {'title': {'internal': 1}}),
            (row, {'price': float('nan')}),
        ):
            with self.subTest(field=next(iter(change))), patch.dict(obj, change):
                with self.assertRaises(ValueError):
                    showcase.validate(self.view, self.view, self.products)


if __name__ == '__main__':
    unittest.main()
