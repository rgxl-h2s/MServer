#!/bin/sh
set -eu
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$SCRIPT_DIR"
echo "MServer Studio setup check"
if ! command -v java >/dev/null 2>&1; then
  echo "Java was not found. Install a supported Java runtime from its official provider,"
  echo "then rerun this script. This script will not install software for you."
  exit 1
fi
if [ ! -f "server.jar" ]; then
  echo "server.jar is missing. Obtain it from your chosen software's official source."
  exit 1
fi
echo "Checks passed. Review README.txt and the server EULA before starting."
