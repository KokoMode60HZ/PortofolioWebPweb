const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { db } = require('../db');
const { requireApiAuth } = require('../middleware/auth');

const router = express.Router();

const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `${unique}${ext}`);
  }
});

const fileFilter = (_req, file, cb) => {
  const ok = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mimetype);
  cb(ok ? null : new Error('Tipe file tidak didukung (hanya jpg, png, webp, gif)'), ok);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 }
});

// Helper: validate fields
function isValidUrl(u) {
  if (!u) return true;
  try {
    const url = new URL(u);
    return ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function sanitizeDescription(desc) {
  if (!desc) return '';
  const hasLink = /(https?:\/\/|www\.)/i.test(desc);
  if (hasLink) throw new Error('Keterangan tidak boleh mengandung link');
  return desc.replace(/<[^>]*>/g, '').trim();
}

const ALLOWED_CATEGORIES = new Set(['pkl', 'personal', 'sekolah']);

// GET all projects (public)
router.get('/', (_req, res) => {
  db.all('SELECT * FROM projects ORDER BY created_at DESC', [], (err, projects) => {
    if (err) return res.status(500).json({ message: 'DB error' });

    db.all('SELECT * FROM project_images', [], (err2, images) => {
      if (err2) return res.status(500).json({ message: 'DB error' });

      const map = {};
      for (const img of images) {
        if (!map[img.project_id]) map[img.project_id] = [];
        map[img.project_id].push({
          id: img.id,
          url: '/uploads/' + path.basename(img.file_path),
          alt: img.alt || ''
        });
      }

      const result = projects.map(p => ({
        id: p.id,
        title: p.title,
        description: p.description,
        category: p.category,
        github_url: p.github_url,
        demo_url: p.demo_url,
        created_at: p.created_at,
        images: map[p.id] || []
      }));

      res.json(result);
    });
  });
});

// CREATE project (admin)
router.post('/', requireApiAuth, upload.array('images', 10), (req, res) => {
  try {
    const { title, description, category, github_url, demo_url } = req.body;

    if (!title || !category) {
      return res.status(400).json({ message: 'Title dan kategori wajib diisi' });
    }
    if (!ALLOWED_CATEGORIES.has(category)) {
      return res.status(400).json({ message: 'Kategori tidak valid' });
    }
    if (!isValidUrl(github_url) || !isValidUrl(demo_url)) {
      return res.status(400).json({ message: 'URL Github/Demo tidak valid' });
    }

    const safeDesc = sanitizeDescription(description || '');

    db.run(
      'INSERT INTO projects (title, description, category, github_url, demo_url) VALUES (?, ?, ?, ?, ?)',
      [title, safeDesc, category, github_url || null, demo_url || null],
      function (err) {
        if (err) return res.status(500).json({ message: 'Gagal menambahkan project' });

        const projectId = this.lastID;
        const files = req.files || [];

        if (files.length === 0) {
          return res.json({ message: 'Project ditambahkan', id: projectId });
        }

        const stmt = db.prepare('INSERT INTO project_images (project_id, file_path, alt) VALUES (?, ?, ?)');
        for (const f of files) {
          stmt.run([projectId, f.path, '']);
        }
        stmt.finalize(() => {
          res.json({ message: 'Project + gambar ditambahkan', id: projectId });
        });
      }
    );
  } catch (e) {
    return res.status(400).json({ message: e.message || 'Data tidak valid' });
  }
});

// UPDATE project (admin)
router.put('/:id', requireApiAuth, upload.array('images', 10), (req, res) => {
  try {
    const projectId = parseInt(req.params.id, 10);
    const { title, description, category, github_url, demo_url } = req.body;

    if (!title || !category) {
      return res.status(400).json({ message: 'Title dan kategori wajib diisi' });
    }
    if (!ALLOWED_CATEGORIES.has(category)) {
      return res.status(400).json({ message: 'Kategori tidak valid' });
    }
    if (!isValidUrl(github_url) || !isValidUrl(demo_url)) {
      return res.status(400).json({ message: 'URL Github/Demo tidak valid' });
    }

    const safeDesc = sanitizeDescription(description || '');

    db.run(
      'UPDATE projects SET title=?, description=?, category=?, github_url=?, demo_url=? WHERE id=?',
      [title, safeDesc, category, github_url || null, demo_url || null, projectId],
      function (err) {
        if (err) return res.status(500).json({ message: 'Gagal update project' });

        const files = req.files || [];
        if (files.length === 0) {
          return res.json({ message: 'Project diupdate', id: projectId });
        }

        const stmt = db.prepare('INSERT INTO project_images (project_id, file_path, alt) VALUES (?, ?, ?)');
        for (const f of files) {
          stmt.run([projectId, f.path, '']);
        }
        stmt.finalize(() => {
          res.json({ message: 'Project diupdate + gambar ditambahkan', id: projectId });
        });
      }
    );
  } catch (e) {
    return res.status(400).json({ message: e.message || 'Data tidak valid' });
  }
});

// DELETE project (admin) — hapus gambar fisik juga
router.delete('/:id', requireApiAuth, (req, res) => {
  const projectId = parseInt(req.params.id, 10);

  db.all('SELECT file_path FROM project_images WHERE project_id=?', [projectId], (err, rows) => {
    if (err) return res.status(500).json({ message: 'DB error' });

    db.run('DELETE FROM projects WHERE id=?', [projectId], function (err2) {
      if (err2) return res.status(500).json({ message: 'Gagal menghapus project' });

      // Hapus file fisik
      for (const r of rows) {
        const abs = path.resolve(r.file_path);
        if (abs.startsWith(path.resolve(uploadsDir))) {
          fs.existsSync(abs) && fs.unlink(abs, () => {});
        }
      }
      res.json({ message: 'Project dihapus' });
    });
  });
});

module.exports = router;

// DEBUG: daftar file project_images dan apakah file fisik ada
// Akses: GET /api/projects/debug
router.get('/debug', (_req, res) => {
  db.all('SELECT * FROM project_images', [], (err, rows) => {
    if (err) return res.status(500).json({ message: 'DB error', error: err.message });
    const out = rows.map(r => {
      const abs = path.resolve(r.file_path);
      return {
        id: r.id,
        project_id: r.project_id,
        file_path: r.file_path,
        basename: path.basename(r.file_path),
        url: '/uploads/' + path.basename(r.file_path),
        exists: fs.existsSync(abs)
      };
    });
    res.json(out);
  });
});