"""Launch Halation locally using only Python's standard library."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "dist"


def make_server(port):
    if not (STATIC / "index.html").is_file():
        raise FileNotFoundError("dist/index.html is missing. Update or re-clone the repository.")
    handler = partial(SimpleHTTPRequestHandler, directory=str(STATIC))
    # Keep local development private; other devices should use the HTTPS site.
    return ThreadingHTTPServer(("127.0.0.1", port), handler)


def main(argv=None):
    parser = argparse.ArgumentParser(description="Start the Halation Camera local studio.")
    parser.add_argument("--port", type=int, default=8000, help="local port (default: 8000)")
    parser.add_argument("--no-open", action="store_true", help="do not open a browser automatically")
    args = parser.parse_args(argv)
    if not 1 <= args.port <= 65535:
        parser.error("--port must be between 1 and 65535")
    try:
        server = make_server(args.port)
    except OSError as error:
        print(f"Unable to start Halation: {error}", file=sys.stderr)
        print("If the port is busy, try: python launch.py --port 8001", file=sys.stderr)
        return 1
    with server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"Halation Camera is ready: {url}", flush=True)
        print("Keep this window open. Press Ctrl+C to stop the studio.", flush=True)
        if not args.no_open:
            try:
                webbrowser.open(url)
            except (OSError, webbrowser.Error):
                print("Open the address above in your browser.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nHalation Camera stopped.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
