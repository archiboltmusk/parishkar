#!/usr/bin/env bash
# Convert core GeoJSON boundary files under places/ into a single PMTiles vector archive.
# Requires tippecanoe (brew install tippecanoe).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/places/parishkar-boundaries.pmtiles"

if ! command -v tippecanoe >/dev/null 2>&1; then
  echo "tippecanoe not installed. Install with: brew install tippecanoe"
  exit 1
fi

INPUTS=()
for f in \
  "$ROOT/places/in_states.geojson" \
  "$ROOT/places/wb_districts.geojson" \
  "$ROOT/places/wb_parliament.geojson" \
  "$ROOT/places/wb_assembly.geojson" \
  "$ROOT/places/wb_blocks.geojson" \
  "$ROOT/places/wb_towns.geojson" \
  "$ROOT/places/kolkata_wards.geojson"; do
  [ -f "$f" ] && INPUTS+=("$f")
done

if [ "${#INPUTS[@]}" -eq 0 ]; then
  echo "No matching GeoJSON boundary files found under $ROOT/places/"
  exit 1
fi

echo "Building $OUT from ${#INPUTS[@]} files..."
tippecanoe -o "$OUT" --force -zg --drop-densest-as-needed --extend-zooms-if-still-dropping "${INPUTS[@]}"
ls -lh "$OUT"
