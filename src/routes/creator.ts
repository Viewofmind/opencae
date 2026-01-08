import { Hono } from 'hono';
import type { Bindings, Variables, SessionData } from '../types';
import { successResponse, errorResponse } from '../lib/utils';
import { strategyEngine } from '../lib/strategy-engine';

const creator = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Middleware to check if user is creator or admin
creator.use('*', async (c, next) => {
    const sessionId = c.req.header('X-Session-ID');
    if (!sessionId) {
        return c.json(errorResponse('UNAUTHORIZED', 'Session required'), 401);
    }

    const sessionData = await c.env.KV.get(`user:${sessionId}`, 'json') as SessionData | null;
    if (!sessionData || (sessionData.role !== 'creator' && sessionData.role !== 'admin')) {
        return c.json(errorResponse('FORBIDDEN', 'Creator access required'), 403);
    }

    c.set('session', sessionData);
    await next();
});

// GET /api/creator/strategies
// List all strategies owned by the creator
creator.get('/strategies', async (c) => {
    const session = c.get('session');
    if (!session) {
        return c.json(errorResponse('UNAUTHORIZED', 'Session required'), 401);
    }

    try {
        const strategies = await c.env.DB.prepare(
            'SELECT * FROM strategies WHERE owner_id = ? ORDER BY created_at DESC'
        ).bind(session.user_id).all();

        return c.json(successResponse(strategies.results));
    } catch (error) {
        return c.json(errorResponse('DB_ERROR', 'Failed to fetch strategies'), 500);
    }
});

// POST /api/creator/strategies
// Create a new strategy
creator.post('/strategies', async (c) => {
    const session = c.get('session');
    if (!session) {
        return c.json(errorResponse('UNAUTHORIZED', 'Session required'), 401);
    }
    const body = await c.req.json();

    if (!body.name || !body.code) {
        return c.json(errorResponse('INVALID_INPUT', 'Name and code are required'), 400);
    }

    try {
        // Insert strategy
        const result = await c.env.DB.prepare(`
      INSERT INTO strategies (name, description, owner_id, status, visibility)
      VALUES (?, ?, ?, 'draft', 'private')
    `).bind(body.name, body.description || '', session.user_id).run();

        const strategyId = result.meta.last_row_id;

        // Insert initial version
        await c.env.DB.prepare(`
      INSERT INTO strategy_versions (strategy_id, version_tag, code_content, changelog)
      VALUES (?, 'v1.0.0', ?, 'Initial upload')
    `).bind(strategyId, body.code).run();

        return c.json(successResponse({ id: strategyId, message: 'Strategy created successfully' }));
    } catch (error) {
        return c.json(errorResponse('DB_ERROR', 'Failed to create strategy'), 500);
    }
});

// POST /api/creator/strategies/:id/backtest
// Trigger a backtest
creator.post('/strategies/:id/backtest', async (c) => {
    const strategyId = c.req.param('id');
    const body = await c.req.json();

    try {
        // Get latest code
        const version = await c.env.DB.prepare(
            'SELECT code_content, version_tag, id FROM strategy_versions WHERE strategy_id = ? ORDER BY created_at DESC LIMIT 1'
        ).bind(strategyId).first<any>();

        if (!version) {
            return c.json(errorResponse('NOT_FOUND', 'Strategy code not found'), 404);
        }

        // Call Python Engine
        const result = await strategyEngine.runBacktest(
            version.code_content,
            body.params || {},
            body.start_date || '2023-01-01',
            body.end_date
        );

        console.log('Backtest Result:', result);

        if (result.status === 'failed' || result.status === 'error') {
            return c.json({
                success: false,
                error: {
                    code: 'BACKTEST_FAILED',
                    message: result.message || result.error || 'Strategy execution failed',
                    traceback: result.traceback
                }
            }, 400);
        }

        // Save run record
        await c.env.DB.prepare(`
      INSERT INTO strategy_runs (strategy_id, version_id, type, status, result_metrics, started_at, completed_at)
      VALUES (?, ?, 'backtest', 'completed', ?, datetime('now'), datetime('now'))
    `).bind(
            strategyId,
            version.id,
            JSON.stringify(result.metrics)
        ).run();

        return c.json(successResponse(result));
    } catch (error) {
        console.error('Backtest error:', error);
        return c.json(errorResponse('EXECUTION_ERROR', 'Backtest failed'), 500);
    }
});

// PUT /api/creator/strategies/:id
// Update strategy details (visibility, description)
creator.put('/strategies/:id', async (c) => {
    const session = c.get('session');
    if (!session) {
        return c.json(errorResponse('UNAUTHORIZED', 'Session required'), 401);
    }
    const strategyId = c.req.param('id');
    const body = await c.req.json();

    try {
        // Verify ownership
        const strategy = await c.env.DB.prepare(
            'SELECT id FROM strategies WHERE id = ? AND owner_id = ?'
        ).bind(strategyId, session.user_id).first();

        if (!strategy) {
            return c.json(errorResponse('NOT_FOUND', 'Strategy not found or unauthorized'), 404);
        }

        const updates: string[] = [];
        const params: any[] = [];

        if (body.visibility && ['public', 'private'].includes(body.visibility)) {
            updates.push('visibility = ?');
            params.push(body.visibility);
        }

        if (body.status && body.status === 'pending_approval') {
            updates.push('status = ?');
            params.push('pending_approval');
        }

        if (body.description) {
            updates.push('description = ?');
            params.push(body.description);
        }

        if (updates.length === 0) {
            return c.json(errorResponse('INVALID_INPUT', 'No valid updates provided'), 400);
        }

        params.push(strategyId);

        await c.env.DB.prepare(`
            UPDATE strategies 
            SET ${updates.join(', ')}, updated_at = datetime('now')
            WHERE id = ?
        `).bind(...params).run();

        return c.json(successResponse({ message: 'Strategy updated successfully' }));
    } catch (error) {
        return c.json(errorResponse('DB_ERROR', 'Failed to update strategy'), 500);
    }
});

export default creator;
