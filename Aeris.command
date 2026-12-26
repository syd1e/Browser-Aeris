#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [ ! -d build/Aeris.app ]; then python3 build.py; fi
exec ./build/Aeris.app/Contents/MacOS/firefox -no-remote -profile "$PWD/profile" -purgecaches
