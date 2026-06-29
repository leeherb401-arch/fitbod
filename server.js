// CoreUnity Landing Page & Blog Server
// Serves the marketing site on port 3000 (public)
// Proxies /api/* requests to the backend on port 8000

const http = require('http');
const fs = require('fs');
const path = require('path');

const PUBLIC_DIR = path.join(__dirname, 'public');
const PORT = 3000;
const HOST = '0.0.0.0'; // Bind to all interfaces for public access
const API_BACKEND = { host: '127.0.0.1', port: 8000 };

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
};

const BLOG_POSTS_PATH = '/home/team/shared/marketing/blog';

// In-memory waitlist store (for demo — replace with DB in production)
const waitlist = [];

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // --- Proxy all /api/* requests to the backend on port 8000 ---
  if (pathname.startsWith('/api/')) {
    const options = {
      hostname: API_BACKEND.host,
      port: API_BACKEND.port,
      path: pathname + url.search,
      method: req.method,
      headers: { ...req.headers, host: `${API_BACKEND.host}:${API_BACKEND.port}` },
    };

    const proxyReq = http.request(options, (proxyRes) => {
      res.writeHead(proxyRes.statusCode, proxyRes.headers);
      proxyRes.pipe(res);
    });

    proxyReq.on('error', () => {
      // Backend unavailable — return a graceful error
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Backend service unavailable', status: 'degraded' }));
    });

    req.pipe(proxyReq);
    return;
  }

  // --- Sitemap ---
  if (pathname === '/sitemap.xml') {
    const baseUrl = 'https://coreunity.app';
    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${baseUrl}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>
</urlset>`;
    res.writeHead(200, { 'Content-Type': 'application/xml' });
    res.end(sitemap);
    return;
  }

  // --- Robots ---
  if (pathname === '/robots.txt') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('User-agent: *\nAllow: /\nSitemap: https://coreunity.app/sitemap.xml\n');
    return;
  }

  // --- Launch HQ Dashboard ---
  if (pathname === '/owner/dashboard' || pathname === '/launch-hq') {
    fs.readFile(path.join(PUBLIC_DIR, 'owner-dashboard.html'), (err, data) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Launch HQ not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
    return;
  }

  // --- Serve Static Files ---
  // Priority: 1. /public (landing page), 2. /dist (Expo web export)
  let filePath = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : pathname);

  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      // Fallback to dist/ directory (Expo web build)
      const DIST_DIR = path.join(__dirname, 'dist');
      filePath = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname);
      const ext2 = path.extname(filePath);
      const contentType2 = MIME_TYPES[ext2] || 'application/octet-stream';

      fs.readFile(filePath, (err2, data2) => {
        if (err2) {
          // SPA fallback: serve index.html from public
          fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (err3, data3) => {
            if (err3) {
              res.writeHead(404, { 'Content-Type': 'text/plain' });
              res.end('404 Not Found');
              return;
            }
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(data3);
          });
          return;
        }
        res.writeHead(200, { 'Content-Type': contentType2 });
        res.end(data2);
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`🌐 CoreUnity Landing Page Server`);
  console.log(`📡 Serving on http://${HOST}:${PORT}`);
  console.log(`📝 Public URL: http://localhost:${PORT}`);
  console.log(`📊 API endpoints:`);
  console.log(`   GET  /api/health`);
  console.log(`   POST /api/waitlist`);
  console.log(`   GET  /api/waitlist/count`);
  console.log(`   GET  /api/blog/posts`);
  console.log(`   GET  /api/blog/posts/:slug`);
  console.log(`   GET  /api/seo/metadata`);
  console.log(`   GET  /sitemap.xml`);
  console.log(`   GET  /robots.txt`);
  console.log(`\n📱 Production Build: EAS (Android AAB / iOS IPA)`);
  console.log(`   - Bundle ID: com.coreunity.app`);
  console.log(`   - Version: 1.0.0 (build 1)`);
});