#!/usr/bin/env sh
# Re-creates public/tiles/west-bank.pmtiles from the latest Protomaps daily build.
# Needs the pmtiles CLI: https://github.com/protomaps/go-pmtiles/releases
# Pick a build name from https://maps.protomaps.com/builds/ (e.g. 20261203.pmtiles).
set -e
BUILD="${1:?usage: scripts/fetch-tiles.sh 20261203}"
pmtiles extract "https://build.protomaps.com/${BUILD}.pmtiles" public/tiles/west-bank.pmtiles \
  --bbox=34.80,31.25,35.65,32.65 --maxzoom=14
