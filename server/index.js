import express from 'express';
import cookieParser from 'cookie-parser';
import './db.js';
import authRouter from './routes/auth.js';
import capsulesRouter from './routes/capsules.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set');
  process.exit(1);
}

const app = express();
const port = process.env.PORT || 3000;

// render terminates ssl at the proxy, need trust proxy for secure cookies to stick
app.set('trust proxy', 1);

app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/capsules', capsulesRouter);

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(port, () => {
  console.log(`server listening on ${port}`);
});
