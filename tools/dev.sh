#!/bin/sh
# startet den Vite-Server, falls er nicht läuft
curl -s -o /dev/null localhost:5199 || { (setsid npx vite --port 5199 --strictPort >/tmp/vite.log 2>&1 &); sleep 3; }
