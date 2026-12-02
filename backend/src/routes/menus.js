import { Router } from 'express';
import { HttpError, parseNonNegativeInt, parsePositiveInt } from '../utils/httpError.js';

function validateMenuInput(body, { partial = false } = {}) {
  const result = {};

  if (!partial || body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) {
      throw new HttpError(400, '메뉴 이름은 필수입니다.');
    }
    if (name.length > 100) {
      throw new HttpError(400, '메뉴 이름은 100자 이하여야 합니다.');
    }
    result.name = name;
  }

  if (!partial || body.description !== undefined) {
    result.description = typeof body.description === 'string' ? body.description.trim() : '';
  }

  if (!partial || body.price !== undefined) {
    result.price = parseNonNegativeInt(body.price, '가격');
  }

  if (!partial || body.stock !== undefined) {
    result.stock = parseNonNegativeInt(body.stock ?? 0, '재고');
  }

  if (!partial || body.image_url !== undefined) {
    result.image_url = typeof body.image_url === 'string' ? body.image_url.trim() : '';
  }

  return result;
}

export function createMenusRouter(db) {
  const router = Router();

  router.get('/', async (_req, res, next) => {
    try {
      const { rows } = await db.query(
        'SELECT id, name, description, price, stock, image_url, created_at, updated_at FROM menus ORDER BY id ASC',
      );
      res.json(rows);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id, '메뉴 ID');
      const { rows } = await db.query(
        'SELECT id, name, description, price, stock, image_url, created_at, updated_at FROM menus WHERE id = $1',
        [id],
      );
      if (rows.length === 0) {
        throw new HttpError(404, '해당 커피 메뉴를 찾을 수 없습니다.');
      }
      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const data = validateMenuInput(req.body || {});
      const { rows } = await db.query(
        `INSERT INTO menus (name, description, price, stock, image_url)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, description, price, stock, image_url, created_at, updated_at`,
        [data.name, data.description, data.price, data.stock, data.image_url],
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        return next(new HttpError(409, '이미 등록된 커피 메뉴 이름입니다.'));
      }
      next(err);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id, '메뉴 ID');
      const data = validateMenuInput(req.body || {});
      const { rows } = await db.query(
        `UPDATE menus
         SET name = $1,
             description = $2,
             price = $3,
             stock = $4,
             image_url = $5,
             updated_at = NOW()
         WHERE id = $6
         RETURNING id, name, description, price, stock, image_url, created_at, updated_at`,
        [data.name, data.description, data.price, data.stock, data.image_url, id],
      );
      if (rows.length === 0) {
        throw new HttpError(404, '해당 커피 메뉴를 찾을 수 없습니다.');
      }
      res.json(rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        return next(new HttpError(409, '이미 등록된 커피 메뉴 이름입니다.'));
      }
      next(err);
    }
  });

  router.patch('/:id/stock', async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id, '메뉴 ID');
      const { stock, delta } = req.body || {};

      if (stock === undefined && delta === undefined) {
        throw new HttpError(400, 'stock 또는 delta 값이 필요합니다.');
      }

      const updated = await db.withTransaction(async (client) => {
        const { rows: existingRows } = await client.query(
          'SELECT id, stock FROM menus WHERE id = $1 FOR UPDATE',
          [id],
        );
        if (existingRows.length === 0) {
          throw new HttpError(404, '해당 커피 메뉴를 찾을 수 없습니다.');
        }

        let nextStock;
        if (stock !== undefined) {
          nextStock = parseNonNegativeInt(stock, '재고');
        } else {
          const parsedDelta = Number(delta);
          if (!Number.isInteger(parsedDelta)) {
            throw new HttpError(400, 'delta는 정수여야 합니다.');
          }
          nextStock = existingRows[0].stock + parsedDelta;
          if (nextStock < 0) {
            throw new HttpError(400, '재고는 0보다 작아질 수 없습니다.');
          }
        }

        const { rows } = await client.query(
          `UPDATE menus
           SET stock = $1, updated_at = NOW()
           WHERE id = $2
           RETURNING id, name, description, price, stock, image_url, created_at, updated_at`,
          [nextStock, id],
        );
        return rows[0];
      });

      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = parsePositiveInt(req.params.id, '메뉴 ID');
      const { rows } = await db.query(
        'DELETE FROM menus WHERE id = $1 RETURNING id',
        [id],
      );
      if (rows.length === 0) {
        throw new HttpError(404, '해당 커피 메뉴를 찾을 수 없습니다.');
      }
      res.json({ deletedId: rows[0].id });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
