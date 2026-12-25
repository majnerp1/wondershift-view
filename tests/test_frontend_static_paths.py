"""Regrese: každý lokální import frontendu musí být dostupný přes HA."""
import ast
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "custom_components" / "wondershift_view"

class StaticPathsTest(unittest.TestCase):
    def test_all_frontend_modules_served(self):
        tree = ast.parse((ROOT / "__init__.py").read_text())
        registered = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Call) and getattr(node.func, "id", None) == "StaticPathConfig":
                if isinstance(node.args[0], ast.JoinedStr):
                    for comp in ast.walk(tree):
                        if isinstance(comp, ast.comprehension) and isinstance(comp.target, ast.Name) and comp.target.id == "name" and isinstance(comp.iter, ast.Tuple):
                            registered.update(str(ast.literal_eval(item)) for item in comp.iter.elts)
        frontend = ROOT / "frontend"
        for path in frontend.glob("*.js"):
            if path.name == "maplibre-gl.js":
                continue
            self.assertIn(path.name, registered, f"HA nepublikuje {path.name}")
            for dep in re.findall(r'["\x27]\./([^"\x27?]+\.js)(?:\?[^"\x27]*)?["\x27]', path.read_text()):
                self.assertIn(dep, registered, f"{path.name}: {dep} není publikován")
                self.assertTrue((frontend / dep).is_file(), dep)
        for name in registered:
            self.assertTrue((frontend / name).is_file(), name)

if __name__ == "__main__":
    unittest.main()
