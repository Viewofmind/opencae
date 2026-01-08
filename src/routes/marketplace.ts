import { Hono } from 'hono';
import type { Bindings, Variables } from '../types';
import { successResponse, errorResponse } from '../lib/utils';

const marketplace = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// GET /api/marketplace/strategies
// List all live public strategies
marketplace.get('/strategies', async (c) => {
    try {
        const strategies = await c.env.DB.prepare(`
            SELECT 
                s.id, 
                s.name, 
                s.description, 
                s.cagr, 
                s.max_drawdown, 
                s.win_rate,
                s.created_at,
                u.name as creator_name,
                u.email as creator_email
            FROM strategies s
            JOIN users u ON s.owner_id = u.id
            WHERE s.status = 'live' AND s.visibility = 'public'
            ORDER BY s.cagr DESC
        `).all();

        return c.json(successResponse(strategies.results));
    } catch (error) {
        console.error('Marketplace fetch error:', error);
        return c.json(errorResponse('DB_ERROR', 'Failed to fetch marketplace strategies'), 500);
    }
});

// GET /api/marketplace/strategies/:id
// Get details of a specific strategy
marketplace.get('/strategies/:id', async (c) => {
    const id = c.req.param('id');
    try {
        const strategy = await c.env.DB.prepare(`
            SELECT 
                s.*,
                u.name as creator_name
            FROM strategies s
            JOIN users u ON s.owner_id = u.id
            WHERE s.id = ? AND s.status = 'live' AND s.visibility = 'public'
        `).bind(id).first();

        if (!strategy) {
            return c.json(errorResponse('NOT_FOUND', 'Strategy not found'), 404);
        }

        // Get latest version stats if needed, or recent run history
        const recentRuns = await c.env.DB.prepare(`
            SELECT * FROM strategy_runs 
            WHERE strategy_id = ? AND status = 'completed' 
            ORDER BY completed_at DESC LIMIT 5
        `).bind(id).all();

        return c.json(successResponse({ strategy, recentRuns: recentRuns.results }));
    } catch (error) {
        return c.json(errorResponse('DB_ERROR', 'Failed to fetch strategy details'), 500);
    }
});

export default marketplace;
