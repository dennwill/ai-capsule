import { Router } from 'express';
import db from '../db.js';
import requireAuth from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const textFields = [
  'project_name',
  'prompt_title',
  'prompt_version',
  'prompt_text',
  'response_summary',
  'category',
  'usefulness',
  'screenshot_url',
  'notes',
];
const requiredFields = ['project_name', 'prompt_title', 'prompt_text'];

function clean(body = {}) {
  const data = {};
  for (const field of textFields) {
    const value = body[field];
    data[field] = typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
  }
  data.reviewed = body.reviewed ? 1 : 0;
  data.improved = body.improved ? 1 : 0;
  return data;
}

function validate(data, res) {
  const missing = requiredFields.filter((field) => !data[field]);
  if (missing.length) {
    res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
    return false;
  }
  return true;
}

router.get('/', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM capsules WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(req.user.id);
  res.json(rows);
});

router.post('/', (req, res) => {
  const data = clean(req.body);
  if (!validate(data, res)) return;

  const result = db
    .prepare(
      `INSERT INTO capsules
        (user_id, project_name, prompt_title, prompt_version, prompt_text, response_summary,
         category, usefulness, reviewed, improved, screenshot_url, notes)
       VALUES
        (@user_id, @project_name, @prompt_title, @prompt_version, @prompt_text, @response_summary,
         @category, @usefulness, @reviewed, @improved, @screenshot_url, @notes)`
    )
    .run({ ...data, user_id: req.user.id });

  const created = db.prepare('SELECT * FROM capsules WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(created);
});

router.put('/:id', (req, res) => {
  const data = clean(req.body);
  if (!validate(data, res)) return;

  const result = db
    .prepare(
      `UPDATE capsules SET
        project_name = @project_name, prompt_title = @prompt_title,
        prompt_version = @prompt_version, prompt_text = @prompt_text,
        response_summary = @response_summary, category = @category,
        usefulness = @usefulness, reviewed = @reviewed, improved = @improved,
        screenshot_url = @screenshot_url, notes = @notes
       WHERE id = @id AND user_id = @user_id`
    )
    .run({ ...data, id: req.params.id, user_id: req.user.id });

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Capsule not found' });
  }
  const updated = db.prepare('SELECT * FROM capsules WHERE id = ?').get(req.params.id);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const result = db
    .prepare('DELETE FROM capsules WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user.id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Capsule not found' });
  }
  res.status(204).end();
});

export default router;
