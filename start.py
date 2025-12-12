#!/usr/bin/env python3
"""
start.py

Simple launcher for the FastAPI app. Usage examples:

  # start normally
  python start.py

  # start with auto-reload (development)
  python start.py --reload

  # override host/port
  python start.py --host 127.0.0.1 --port 8080

Notes:
- This runs the app referenced by the import string "app.main:app".
  Using the import-string instead of passing an app object helps Uvicorn
  enable the automatic reloader correctly.
- Run this from your project root so Python finds the `app` package.
"""
import os
import argparse
import uvicorn
from app.core.settings import get_settings

def parse_args():
    p = argparse.ArgumentParser(prog="start.py", description="Run the FastAPI app with uvicorn")
    p.add_argument("--host", "-H", help="Host to bind (overrides ENV/setting)", default=None)
    p.add_argument("--port", "-P", type=int, help="Port to bind (overrides ENV/setting)", default=None)
    p.add_argument("--reload", "-r", action="store_true", help="Enable auto-reload (dev only)")
    p.add_argument("--log-level", "-l", default="info", help="Uvicorn log level (debug, info, warning, error)")
    return p.parse_args()

def main():
    args = parse_args()

    # Load settings (may read .env). We don't require host/port in Settings,
    # so default to env vars or sensible defaults here.
    settings = get_settings()

    host = args.host or settings.HOST or "0.0.0.0"
    port = args.port or settings.PORT or 8000

    # Use import string for reload compatibility: "module:app"
    uvicorn_kwargs = dict(
        app="app.main:app",
        host=host,
        port=port,
        log_level=args.log_level,
        reload=args.reload,
    )

    # On Windows, using --reload triggers a subprocess spawn; ensure your
    # environment and imports are safe for multiprocessing spawn.
    print(f"Starting uvicorn with: host={host}, port={port}, reload={args.reload}")
    uvicorn.run(**uvicorn_kwargs)

if __name__ == "__main__":
    main()
