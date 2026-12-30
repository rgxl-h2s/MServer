#!/bin/sh
set -eu
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$SCRIPT_DIR"
./setup.sh
exec java "-Xms1G" "-Xmx4G" -jar server.jar nogui
