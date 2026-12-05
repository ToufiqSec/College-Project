import express from 'express';
import { apiRouter } from '../src/backend/routes/api.ts';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use('/api', apiRouter);

export default app;
