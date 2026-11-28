
require('dotenv').config();

const express = require('express');
const http = require('http');
const cors = require('cors');
const path = require('path');
const crypto = require('crypto');
const { Server } = require('socket.io');
const multer = require('multer');

const db = require('./config/database');
const supabase = require('./config/supabase');
const setupChatHandlers = require('./socket/chat');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_ORIGIN || '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || '*'
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Local static files
// Vercel does not serve these through Express static middleware.
if (process.env.NODE_ENV !== 'production') {
  app.use(express.static(path.join(__dirname, 'public')));
}

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await db.query('SELECT 1');

    res.json({
      status: 'ok',
      database: 'connected'
    });
  } catch (error) {
    console.error('Database health check failed:', error);

    res.status(503).json({
      status: 'error',
      database: 'unavailable'
    });
  }
});

// Authentication and application routes
const authRoutes = require('./routes/auth');

app.use('/api/auth', authRoutes);
app.use('/api', authRoutes);

app.use('/api/users', require('./routes/users'));
app.use('/api/fund-requests', require('./routes/fund-requests'));
app.use('/api/resources', require('./routes/resources'));
app.use('/api/chat', require('./routes/chat'));

const authMiddleware = require('./middleware/auth');

// File upload configuration
const allowedExtensions = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx'
]);

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 2
  },

  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();

    if (!allowedExtensions.has(ext)) {
      return cb(
        new Error(
          'Only PDF, DOC, DOCX, XLS and XLSX files are allowed.'
        )
      );
    }

    cb(null, true);
  }
});

// Upload a document to private Supabase Storage
async function uploadToSupabase(file, userId) {
  const ext = path.extname(file.originalname).toLowerCase();

  const fileName =
    `${userId}/${crypto.randomUUID()}${ext}`;

  const { error } = await supabase.storage
    .from('gsen-documents')
    .upload(fileName, file.buffer, {
      contentType: file.mimetype,
      upsert: false
    });

  if (error) {
    throw error;
  }

  return fileName;
}

// Funding document upload endpoint
app.post(
  '/api/upload',
  authMiddleware,

  (req, res, next) => {
    if (req.user.userType !== 'startup') {
      return res.status(403).json({
        error: 'Only startups can upload funding documents.'
      });
    }

    next();
  },

  upload.fields([
    { name: 'businessPlan', maxCount: 1 },
    { name: 'financialProjections', maxCount: 1 }
  ]),

  async (req, res) => {
    const files = req.files || {};

    if (
      !files.businessPlan?.[0] ||
      !files.financialProjections?.[0]
    ) {
      return res.status(400).json({
        error: 'Please upload both required documents.'
      });
    }

    let businessPlanPath;
    let financialPath;

    try {
      businessPlanPath = await uploadToSupabase(
        files.businessPlan[0],
        req.user.id
      );

      financialPath = await uploadToSupabase(
        files.financialProjections[0],
        req.user.id
      );

      res.json({
        businessPlanUrl: businessPlanPath,
        financialProjectionsUrl: financialPath
      });

    } catch (error) {
      console.error('Supabase upload error:', error);

      const pathsToRemove = [
        businessPlanPath,
        financialPath
      ].filter(Boolean);

      if (pathsToRemove.length) {
        const { error: cleanupError } = await supabase.storage
          .from('gsen-documents')
          .remove(pathsToRemove);

        if (cleanupError) {
          console.error('Upload cleanup failed:', cleanupError);
        }
      }

      res.status(500).json({
        error: 'Could not upload funding documents.'
      });
    }
  }
);

// Socket.IO handlers
setupChatHandlers(io);

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Server error:', err);

  res.status(err.status || 500).json({
    error: err.message || 'Something went wrong.'
  });
});

// Local development server
const PORT = Number(process.env.PORT) || 3000;

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`GSEN running at http://localhost:${PORT}`);
  });
}

// Export for Vercel
module.exports = server;
