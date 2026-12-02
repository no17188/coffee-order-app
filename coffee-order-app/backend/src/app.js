import express from 'express';
import cors from 'cors';
import { createMenusRouter } from './routes/menus.js';
import { createOrdersRouter } from './routes/orders.js';
import { HttpError } from './utils/httpError.js';

export function createApp(db) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', async (_req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ ok: true, database: 'connected' });
    } catch (err) {
      res.status(503).json({
        ok: false,
        database: 'disconnected',
        error: err.message,
      });
    }
  });

  app.use('/api/menus', createMenusRouter(db));
  app.use('/api/orders', createOrdersRouter(db));

  app.use((_req, _res, next) => {
    next(new HttpError(404, '요청하신 API 경로를 찾을 수 없습니다.'));
  });

  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    if (status >= 500) {
      console.error(err);
    }
    res.status(status).json({
      error: status >= 500 ? '서버 내부 오류가 발생했습니다.' : err.message,
    });
  });

  return app;
}
