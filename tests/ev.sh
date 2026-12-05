#!/bin/bash
# usage: ev.sh <file-with-hoon>   — evaluates with vere eval, strips colour codes
V="${UR808_VERE:-vere}"
"$V" eval < "$1" 2>&1 | grep -v '^lite:' | sed $'s/\x1b\\[[0-9;]*m//g'
