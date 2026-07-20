import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import './db'; // Initialize database on startup
import authRoutes from './routes/auth';
import profileRoutes from './routes/profile';
import streakRoutes from './routes/streak';
import discoveryRoutes from './routes/discovery';
import matchesRoutes from './routes/matches';
import messagesRoutes from './routes/messages';
import premiumRoutes from './routes/premium';
import uploadRoutes from './routes/upload';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.NODE_ENV === 'production' ? 3000 : 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Serve uploaded files
app.use('/uploads', express.static(path.join(__dirname, '../../uploads')));

// Serve static frontend in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../../site/dist')));
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/streak', streakRoutes);
app.use('/api', discoveryRoutes);
app.use('/api/matches', matchesRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/premium', premiumRoutes);
app.use('/api/upload', uploadRoutes);

// SPA fallback for production
if (process.env.NODE_ENV === 'production') {
  app.get('*', (_req, res) => {
    res.sendFile(path.join(__dirname, '../../site/dist/index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});

export default app;
