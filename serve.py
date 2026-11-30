# שרת פיתוח למשחק: כמו "python -m http.server", אבל בלי מטמון בדפדפן,
# כדי שרענון (F5) תמיד יציג את הגרסה העדכנית של הקבצים ולא גרסה ישנה.
# הרצה:  python serve.py [פורט]      (ברירת מחדל: 5173)
import http.server
import sys


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, max-age=0')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
    http.server.ThreadingHTTPServer(('127.0.0.1', port), NoCache).serve_forever()
