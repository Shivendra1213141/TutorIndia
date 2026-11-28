import { Router } from 'express';
import { requireAuth, loadTutor } from '../middleware/auth.js';
import { ah } from '../utils/helpers.js';
import { issueUpload } from '../services/uploads.js';

const router = Router();
router.post('/', requireAuth('tutor'), loadTutor, ah(async (req, res) => {
    const ticket = await issueUpload({ user: req.user, tutor: req.tutor, input: req.body });
    res.set('Cache-Control', 'no-store').status(201).json(ticket);
}));
export default router;
