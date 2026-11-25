require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');
const db = require('./config/database');
const setupChatHandlers = require('./socket/chat');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_ORIGIN || '*' } });
app.use(cors({ origin: process.env.CLIENT_ORIGIN || '*' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
const uploadDir = path.join(__dirname, 'public', 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

app.get('/api/health', async (_req, res) => {
  try { await db.query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }); }
  catch (_error) { res.status(503).json({ status: 'error', database: 'unavailable' }); }
});
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);
app.use('/api', authRoutes);
app.use('/api/users', require('./routes/users'));
app.use('/api/fund-requests', require('./routes/fund-requests'));
app.use('/api/resources', require('./routes/resources'));
const authMiddleware = require('./middleware/auth');
const multer = require('multer');
const allowedExtensions = new Set(['.pdf', '.doc', '.docx', '.xls', '.xlsx']);
const storage = multer.diskStorage({ destination: (_req, _file, cb) => cb(null, uploadDir), filename: (_req, file, cb) => cb(null, `${Date.now()}-${require('crypto').randomBytes(8).toString('hex')}${path.extname(file.originalname).toLowerCase()}`) });
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024, files: 2 }, fileFilter: (_req, file, cb) => allowedExtensions.has(path.extname(file.originalname).toLowerCase()) ? cb(null, true) : cb(new Error('Only PDF, DOC, DOCX, XLS and XLSX files are allowed.')) });
app.post('/api/upload', authMiddleware, (req, res, next) => { if (req.user.userType !== 'startup') return res.status(403).json({ error: 'Only startups can upload funding documents.' }); next(); }, upload.fields([{ name: 'businessPlan', maxCount: 1 }, { name: 'financialProjections', maxCount: 1 }]), (req, res) => { const files = req.files || {}; if (!files.businessPlan?.[0] || !files.financialProjections?.[0]) return res.status(400).json({ error: 'Please upload both required documents.' }); res.json({ businessPlanUrl: `/uploads/${files.businessPlan[0].filename}`, financialProjectionsUrl: `/uploads/${files.financialProjections[0].filename}` }); });
app.use('/api/chat', require('./routes/chat'));
setupChatHandlers(io);
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Something went wrong.' });
});
const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, () => console.log(`GSEN running at http://localhost:${PORT}`));
