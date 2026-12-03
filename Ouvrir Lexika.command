#!/bin/bash
# Lance Lexika dans ton navigateur. Laisse cette fenêtre ouverte pendant que tu joues.
cd "$(dirname "$0")/dist" || exit 1
PORT=8765
OLD=$(lsof -ti tcp:$PORT 2>/dev/null)
if [ -n "$OLD" ]; then echo "Arrêt de l'ancienne version…"; kill $OLD 2>/dev/null; sleep 1; fi
echo "Lexika démarre sur http://localhost:$PORT — ferme cette fenêtre pour arrêter"
(sleep 1; open "http://localhost:$PORT/?v=$(date +%s)") &
exec python3 - "$PORT" <<'PY'
import http.server, sys
class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), NoCache).serve_forever()
PY
