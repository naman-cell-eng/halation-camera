"""Tests for the dependency-free local launcher."""
import os
from pathlib import Path
import unittest
from unittest.mock import patch
import launch


class LauncherTests(unittest.TestCase):
    def test_static_path_is_independent_of_working_directory(self):
        old = Path.cwd()
        try:
            os.chdir(old.parent)
            with patch.object(launch, "ThreadingHTTPServer") as server:
                launch.make_server(8000)
                address, handler = server.call_args.args
                self.assertEqual(address, ("127.0.0.1", 8000))
                self.assertEqual(Path(handler.keywords["directory"]), launch.ROOT / "dist")
                self.assertTrue((launch.STATIC / "index.html").is_file())
        finally:
            os.chdir(old)

    def test_port_conflict_returns_clear_failure(self):
        with patch.object(launch, "make_server", side_effect=OSError("Address in use")), patch("sys.stderr"):
            self.assertEqual(launch.main(["--no-open"]), 1)

    def test_invalid_port_is_rejected(self):
        with patch("sys.stderr"), self.assertRaises(SystemExit):
            launch.main(["--port", "70000"])


if __name__ == "__main__":
    unittest.main()
