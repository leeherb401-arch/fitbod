// CoreUnity Backend API Server
// Lightweight Express-like server for database-backed APIs
// Runs on port 8000, proxied by the landing page server (port 3000)

const http = require('http');
const { execSync } = require('child_process');

const PORT = 8000;
const HOST = '0.0.0.0';

function teamDb(sql) {
  try {
    const result = execSync(`team-db "${sql.replace(/"/g, '\\"')}"`, {
      encoding: 'utf-8',
      timeout: 10000,
    });
    return JSON.parse(result.trim() || '[]');
  } catch (e) {
    console.error('[DB] Error:', e.message);
    return null;
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // --- Health Check ---
  if (pathname === '/api/health') {
    res.writeHead(200);
    res.end(JSON.stringify({ status: 'ok', service: 'coreunity-backend', uptime: process.uptime() }));
    return;
  }

  // --- Waitlist Signup ---
  if (pathname === '/api/waitlist' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        if (!data.email || !data.email.includes('@')) {
          res.writeHead(400);
          res.end(JSON.stringify({ error: 'Valid email required' }));
          return;
        }

        const email = data.email.toLowerCase().replace(/'/g, "''");
        const name = data.name ? data.name.replace(/'/g, "''") : '';
        const source = data.source || 'web';

        // Check for existing entry
        const existing = teamDb(`SELECT email FROM waitlist WHERE email = '${email}'`);
        if (existing && existing.length > 0) {
          res.writeHead(200);
          res.end(JSON.stringify({ success: true, message: 'Already on the waitlist' }));
          return;
        }

        // Create profiles/waitlist entry
        const result = teamDb(
          `INSERT INTO waitlist (email, name, source, created_at) VALUES ('${email}', '${name}', '${source}', datetime('now'))`
        );

        if (result === null) {
          // Fallback: try creating the table first
          teamDb(`CREATE TABLE IF NOT EXISTS waitlist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            name TEXT,
            source TEXT DEFAULT 'web',
            created_at TEXT DEFAULT (datetime('now'))
          )`);
          // Retry insert
          teamDb(
            `INSERT OR IGNORE INTO waitlist (email, name, source, created_at) VALUES ('${email}', '${name}', '${source}', datetime('now'))`
          );
        }

        // Get count
        const countResult = teamDb('SELECT COUNT(*) as count FROM waitlist');
        const count = countResult && countResult[0] ? countResult[0].count : 0;

        res.writeHead(200);
        res.end(JSON.stringify({
          success: true,
          waitlistCount: count,
          message: 'Successfully joined the waitlist!',
        }));
      } catch (e) {
        res.writeHead(500);
        res.end(JSON.stringify({ error: 'Server error' }));
      }
    });
    return;
  }

  // --- Waitlist Count ---
  if (pathname === '/api/waitlist/count') {
    const result = teamDb('SELECT COUNT(*) as count FROM waitlist');
    const count = result && result[0] ? result[0].count : 0;
    res.writeHead(200);
    res.end(JSON.stringify({ count }));
    return;
  }

  // --- Blog Posts List ---
  if (pathname === '/api/blog/posts' && req.method === 'GET') {
    try {
      const fs = require('fs');
      const path = require('path');
      const blogDir = '/home/team/shared/marketing/blog';

      const files = fs.readdirSync(blogDir).filter(f => f.endsWith('.md'));
      const posts = files.map(file => {
        const content = fs.readFileSync(path.join(blogDir, file), 'utf-8');
        const frontMatter = {};
        const match = content.match(/^---\n([\s\S]*?)\n---\n/);
        if (match) {
          match[1].split('\n').forEach(line => {
            const [key, ...rest] = line.split(':');
            if (key && rest.length) {
              frontMatter[key.trim()] = rest.join(':').trim().replace(/^"(.*)"$/, '$1');
            }
          });
        }
        return {
          slug: file.replace('.md', ''),
          title: frontMatter.title || 'Untitled',
          date: frontMatter.date || null,
          author: frontMatter.author || 'CoreUnity Team',
          category: frontMatter.category || 'General',
          description: frontMatter.description || '',
        };
      });

      res.writeHead(200);
      res.end(JSON.stringify(posts));
    } catch (e) {
      res.writeHead(200);
      res.end(JSON.stringify([]));
    }
    return;
  }

  // --- Blog Post Detail ---
  const blogMatch = pathname.match(/^\/api\/blog\/posts\/(.+)$/);
  if (blogMatch && req.method === 'GET') {
    const slug = blogMatch[1];
    const filePath = require('path').join('/home/team/shared/marketing/blog', `${slug}.md`);
    try {
      const fs = require('fs');
      const content = fs.readFileSync(filePath, 'utf-8');
      const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
      const frontMatter = {};
      if (match) {
        match[1].split('\n').forEach(line => {
          const [key, ...rest] = line.split(':');
          if (key && rest.length) {
            frontMatter[key.trim()] = rest.join(':').trim().replace(/^"(.*)"$/, '$1');
          }
        });
        res.writeHead(200);
        res.end(JSON.stringify({
          slug,
          title: frontMatter.title || 'Untitled',
          content: match[2].trim(),
          date: frontMatter.date || null,
          author: frontMatter.author || 'CoreUnity Team',
          category: frontMatter.category || 'General',
        }));
      } else {
        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Post not found' }));
      }
    } catch (e) {
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Post not found' }));
    }
    return;
  }

  // --- Coaching Alerts ---
  if (pathname === '/api/coaching/alerts' && req.method === 'GET') {
    const now = new Date();
    const mockAlerts = [
      {
        id: 'ca-001',
        title: 'Sleep Recovery Needed',
        message: 'Your sleep score has been below 70 for 3 consecutive nights. Consider a rest day and early bedtime tonight to avoid HRV decline.',
        severity: 'warning',
        category: 'sleep',
        timestamp: new Date(now.getTime() - 1 * 3600000).toISOString(),
        action: 'View Sleep Tips',
        isRead: false,
      },
      {
        id: 'ca-002',
        title: 'Activity Balance Check',
        message: 'Your activity-to-rest ratio is 3:1 this week — ideal for endurance building. Maintain current training load.',
        severity: 'info',
        category: 'activity',
        timestamp: new Date(now.getTime() - 4 * 3600000).toISOString(),
        action: 'See Week Overview',
        isRead: false,
      },
      {
        id: 'ca-003',
        title: 'Stress Spike Detected',
        message: 'Your resting heart rate is 8 bpm above baseline. This may be early signs of accumulated fatigue. Consider a light recovery day.',
        severity: 'critical',
        category: 'heart_rate',
        timestamp: new Date(now.getTime() - 12 * 3600000).toISOString(),
        action: 'Breathing Exercise',
        isRead: false,
      },
    ];

    res.writeHead(200);
    res.end(JSON.stringify({ alerts: mockAlerts, count: mockAlerts.length }));
    return;
  }

  // --- Stats Dashboard ---
  if (pathname === '/api/stats' && req.method === 'GET') {
    const waitlistResult = teamDb('SELECT COUNT(*) as count FROM waitlist');
    const waitlistCount = waitlistResult && waitlistResult[0] ? waitlistResult[0].count : 0;

    const recentResult = teamDb(
      `SELECT email, source, created_at FROM waitlist ORDER BY created_at DESC LIMIT 5`
    ) || [];

    const recentSignups = recentResult.map(row => {
      const parts = row.email.split('@');
      const domain = parts.length > 1 ? parts[1] : 'unknown';
      const anonymized = parts[0].substring(0, 2) + '***@' + domain;
      return {
        email: anonymized,
        source: row.source || 'web',
        createdAt: row.created_at,
      };
    });

    res.writeHead(200);
    res.end(JSON.stringify({
      waitlistCount,
      founderSlotsTotal: 1000,
      founderSlotsSold: waitlistCount,
      founderSlotsRemaining: Math.max(0, 1000 - waitlistCount),
      recentSignups,
      updatedAt: new Date().toISOString(),
    }));
    return;
  }

  // 404
  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, HOST, () => {
  console.log(`🔧 CoreUnity Backend API Server`);
  console.log(`📡 Serving on http://${HOST}:${PORT}`);
  console.log(`📊 Endpoints:`);
  console.log(`   GET  /api/health`);
  console.log(`   GET  /api/stats  → real-time DB stats`);
  console.log(`   GET  /api/coaching/alerts`);
  console.log(`   POST /api/waitlist  → writes to team-db waitlist table`);
  console.log(`   GET  /api/waitlist/count`);
  console.log(`   GET  /api/blog/posts`);
  console.log(`   GET  /api/blog/posts/:slug`);
});