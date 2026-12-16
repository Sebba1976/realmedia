#!/bin/sh
# Use an installed Xcode and the project version; signing for a phone is performed by the sideloading tool.

set -eu
cd "$(dirname "$0")"
node scripts/build-ios.cjs
