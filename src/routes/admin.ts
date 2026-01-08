import { Hono } from 'hono';
import type { Bindings, Variables, SessionData } from '../types';
import { successResponse, errorResponse } from '../lib/utils';

const admin = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Middleware to check if user is admin
admin.use('*', async (c, next) => {
    const sessionId = c.req.header('X-Session-ID');
    if (!sessionId) {
        return c.json(errorResponse('UNAUTHORIZED', 'Session required'), 401);
    }

    const sessionData = await c.env.KV.get(`user:${sessionId}`, 'json') as SessionData | null;
    if (!sessionData || sessionData.role !== 'admin') {
        return c.json(errorResponse('FORBIDDEN', 'Admin access required'), 403);
    }

    c.set('session', sessionData);
    await next();
});

// GET /api/admin/strategies/pending
// List strategies pending approval
admin.get('/strategies/pending', async (c) => {
    try {
        const strategies = await c.env.DB.prepare(`
      SELECT s.*, Owner.name as owner_name 
      FROM strategies s
      JOIN users Owner ON s.owner_id = Owner.id
      LEFT JOIN strategy_versions Version ON s.id = Version.strategy_id
      WHERE s.status = 'pending_approval'
      GROUP BY s.id
    `).all();

        return c.json(successResponse(strategies.results));
    } catch (error) {
        return c.json(errorResponse('DB_ERROR', 'Failed to fetch pending strategies'), 500);
    }
});

// PUT /api/admin/strategies/:id/status
// Update status (approve/reject)
admin.put('/strategies/:id/status', async (c) => {
    const strategyId = c.req.param('id');
    const body = await c.req.json();

    if (!body.status || !['live', 'rejected', 'archived'].includes(body.status)) {
        return c.json(errorResponse('INVALID_INPUT', 'Valid status required'), 400);
    }

    try {
        await c.env.DB.prepare(
            'UPDATE strategies SET status = ?, updated_at = datetime("now") WHERE id = ?'
        ).bind(body.status, strategyId).run();

        return c.json(successResponse({ updated: true, status: body.status }));
    } catch (error) {
        return c.json(errorResponse('DB_ERROR', 'Failed to update status'), 500);
    }
});

export default admin;
