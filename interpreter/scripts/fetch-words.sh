#!/bin/sh
# Everyday-word frequency lists (FrequencyWords by Hermit Dave, from OpenSubtitles 2018; MIT licensed content list).
# build-kb.mjs uses them so ordinary English and Spanish words never become drug names.
set -e
mkdir -p .cache/kb
for l in en es; do curl -sfL -o .cache/kb/freq-$l.txt "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/$l/${l}_50k.txt"; done
