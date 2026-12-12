#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
source_app="${1:-node_modules/electron/dist/Electron.app}"
target="${2:-dist/EasyPrompt.app}"
test -d "$source_app"
if [[ -e "$target" ]]; then echo "Destination already exists: $target" >&2; exit 1; fi
mkdir -p "$(dirname "$target")"
ditto "$source_app" "$target"
contents="$target/Contents"
mkdir "$contents/Resources/app"
cp package.json main.js engine.js preload.js ui.js index.html style.css "$contents/Resources/app/"
mv "$contents/Resources/default_app.asar" "$contents/Resources/electron-demo.asar"
mv "$contents/MacOS/Electron" "$contents/MacOS/EasyPrompt"
for key in CFBundleDisplayName CFBundleName CFBundleExecutable; do
  plutil -replace "$key" -string EasyPrompt "$contents/Info.plist"
done
plutil -replace CFBundleIdentifier -string com.dansidanutz.easyprompt "$contents/Info.plist"
plutil -replace CFBundleShortVersionString -string 1.0.0 "$contents/Info.plist"
for component in "$contents"/Frameworks/*.app "$contents"/Frameworks/*.framework; do
  codesign --force --sign - "$component"
done
codesign --force --sign - "$target"
codesign --verify --deep --strict "$target"
