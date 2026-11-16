import express from 'express';
import cookieParser from 'cookie-parser';
import './db.js';

const app = express();
const port = process.env.PORT || 3000;

// render terminates ssl at the proxy, need trust proxy for secure cookies to stick
app.set('trust proxy', 1);

app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.listen(port, () => {
  console.log(`server listening on ${port}`);
});
