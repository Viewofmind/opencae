import { Hono } from 'hono';
import type { Bindings, Variables, SessionData, KiteOrder } from '../types';
import { successResponse, errorResponse, decrypt } from '../lib/utils';
import { strategyEngine } from '../lib/strategy-engine';
import { KiteClient } from '../lib/kite';
import { AngelOneClient, AngelOneOrder } from '../lib/angelone';

const portfolio = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Middleware: Require Auth
portfolio.use('*', async (c, next) => {
  const sessionId = c.req.header('X-Session-ID');
  if (!sessionId) return c.json(errorResponse('UNAUTHORIZED', 'Session required'), 401);

  const sessionData = await c.env.KV.get(`user:${sessionId}`, 'json') as SessionData | null;
  if (!sessionData) return c.json(errorResponse('UNAUTHORIZED', 'Invalid session'), 401);

  c.set('session', sessionData);
  await next();
});

// Helper: Get Broker Client
async function getBrokerClient(c: any, brokerAccountId: number) {
  const brokerAccount = await c.env.DB.prepare(
    'SELECT * FROM broker_accounts WHERE id = ? AND is_connected = 1 AND is_active = 1'
  ).bind(brokerAccountId).first<any>();

  if (!brokerAccount?.access_token) return null;

  const brokerType = brokerAccount.broker_type || 'zerodha';
  const encryptionKey = c.env.ENCRYPTION_KEY || 'opencase-default-key-32chars!!!';

  if (brokerType === 'angelone') {
    if (brokerAccount.api_key_encrypted) {
      const apiKey = await decrypt(brokerAccount.api_key_encrypted, encryptionKey);
      return { client: new AngelOneClient(apiKey, brokerAccount.access_token), brokerType };
    }
    return null;
  }

  // Zerodha
  if (brokerAccount.api_key_encrypted && brokerAccount.api_secret_encrypted) {
    const apiKey = await decrypt(brokerAccount.api_key_encrypted, encryptionKey);
    const apiSecret = await decrypt(brokerAccount.api_secret_encrypted, encryptionKey);
    return { client: new KiteClient(apiKey, apiSecret, brokerAccount.access_token), brokerType };
  }

  return null;
}

// Helper: Get Broker Stock Info
async function getBrokerStockInfo(c: any, tickers: string[], brokerType: string) {
  const result: Record<string, { token: string; brokerSymbol: string; exchange: string }> = {};

  for (const ticker of tickers) {
    // Ticker format is usually "SYMBOL.EX" e.g., "NIFTYBEES.NS"
    // We need to split it
    const [symbol, suffix] = ticker.split('.');
    const exchange = suffix === 'NS' ? 'NSE' : 'BSE';

    let query = '';
    if (brokerType === 'angelone') {
      query = `SELECT symbol, exchange, angelone_token, angelone_trading_symbol 
                     FROM master_instruments WHERE symbol = ? AND exchange = ? 
                     AND angelone_token IS NOT NULL LIMIT 1`;
    } else {
      query = `SELECT symbol, exchange, zerodha_token, zerodha_trading_symbol 
                      FROM master_instruments WHERE symbol = ? AND exchange = ? 
                      AND zerodha_token IS NOT NULL LIMIT 1`;
    }

    const instrument = await c.env.DB.prepare(query).bind(symbol, exchange).first<any>();
    if (instrument) {
      if (brokerType === 'angelone') {
        result[ticker] = {
          token: instrument.angelone_token,
          brokerSymbol: instrument.angelone_trading_symbol || symbol,
          exchange
        };
      } else {
        result[ticker] = {
          token: instrument.zerodha_token?.toString(),
          brokerSymbol: instrument.zerodha_trading_symbol || symbol,
          exchange
        };
      }
    }
  }
  return result;
}

// GET /api/portfolio
portfolio.get('/', async (c) => {
  const session = c.get('session');
  try {
    const portfolios = await c.env.DB.prepare(`
            SELECT p.*, s.name as strategy_name 
            FROM portfolios p
            JOIN strategies s ON p.strategy_id = s.id
            WHERE p.user_id = ?
            ORDER BY p.created_at DESC
        `).bind(session.user_id).all();

    return c.json(successResponse(portfolios.results));
  } catch (error) {
    return c.json(errorResponse('DB_ERROR', 'Failed to fetch portfolios'), 500);
  }
});

// POST /api/portfolio/invest
portfolio.post('/invest', async (c) => {
  const session = c.get('session');
  const body = await c.req.json();

  // 1. Validate Input
  if (!body.strategy_id || !body.amount) {
    return c.json(errorResponse('INVALID_INPUT', 'Strategy ID and Amount required'), 400);
  }

  try {
    // 2. Get Active Broker
    let brokerAccountId = c.req.header('X-Active-Broker-ID') ? parseInt(c.req.header('X-Active-Broker-ID')!) : null;
    if (!brokerAccountId) {
      const acc = await c.env.DB.prepare('SELECT id FROM broker_accounts WHERE user_id = ? AND is_connected = 1 AND is_active = 1 LIMIT 1').bind(session.user_id).first<{ id: number }>();
      brokerAccountId = acc?.id || null;
    }

    if (!brokerAccountId) {
      return c.json(errorResponse('NO_BROKER', 'No active broker account found'), 400);
    }

    const brokerClient = await getBrokerClient(c, brokerAccountId);
    if (!brokerClient) return c.json(errorResponse('AUTH_ERROR', 'Broker connection failed'), 401);

    const { client, brokerType } = brokerClient;

    // 3. Get Strategy Target Weights
    const version = await c.env.DB.prepare(
      'SELECT code_content FROM strategy_versions WHERE strategy_id = ? ORDER BY created_at DESC LIMIT 1'
    ).bind(body.strategy_id).first<{ code_content: string }>();

    if (!version) return c.json(errorResponse('NOT_FOUND', 'Strategy code not found'), 404);

    const signal = await strategyEngine.generateSignal(version.code_content, new Date().toISOString().split('T')[0]);
    if (signal.status === 'failed') return c.json(errorResponse('EXECUTION_ERROR', signal.message), 400);

    const targetWeights: Record<string, number> = signal.target_weights;

    // 4. Calculate Orders
    // Fetch LIVE prices to calculate quantities
    const tickers = Object.keys(targetWeights);
    const brokerInfo = await getBrokerStockInfo(c, tickers, brokerType);

    let orders: any[] = [];
    let totalEstimatedCost = 0;

    // Fetch Prices in Batch
    let quotes: Record<string, { last_price: number }> = {};
    if (tickers.length > 0) {
      if (brokerType === 'angelone') {
        const keys = tickers.map(t => {
          const info = brokerInfo[t];
          if (!info) return null;
          return { exchange: info.exchange, symboltoken: info.token, tradingsymbol: info.brokerSymbol };
        }).filter(k => k !== null);

        // @ts-ignore
        const q = await client.getLTP(keys);
        for (const t of tickers) {
          const info = brokerInfo[t];
          if (info && q[`${info.exchange}:${info.brokerSymbol}`]) {
            quotes[t] = q[`${info.exchange}:${info.brokerSymbol}`];
          }
        }
      } else {
        const keys = tickers.map(t => {
          const info = brokerInfo[t];
          return info ? `${info.exchange}:${info.brokerSymbol}` : null;
        }).filter(k => k !== null) as string[];
        // @ts-ignore
        const q = await client.getLTP(keys);
        for (const t of tickers) {
          const info = brokerInfo[t];
          if (info && q[`${info.exchange}:${info.brokerSymbol}`]) {
            quotes[t] = q[`${info.exchange}:${info.brokerSymbol}`];
          }
        }
      }
    }

    // Build Order List
    const capital = body.amount;
    for (const [ticker, weight] of Object.entries(targetWeights)) {
      const info = brokerInfo[ticker];
      const price = quotes[ticker]?.last_price || 0;
      if (!info || price === 0) {
        console.warn(`Skipping ${ticker}: No info or price`);
        continue;
      }

      const quantity = Math.floor((capital * weight) / price);
      if (quantity > 0) {
        const order = {
          tradingsymbol: info.brokerSymbol,
          symboltoken: info.token,
          exchange: info.exchange,
          transaction_type: 'BUY',
          order_type: 'MARKET',
          quantity: quantity,
          product: 'CNX', // Delivery
          validity: 'DAY'
        };
        orders.push(order);
        totalEstimatedCost += quantity * price;
      }
    }

    if (orders.length === 0) return c.json(errorResponse('ORDER_ERROR', 'No valid orders generated (check prices/capital)'), 400);

    // 5. Place Orders
    // @ts-ignore
    const orderResponses = await client.placeMultipleOrders(orders);

    // 6. DB Updates (Create Portfolio)
    // Check for success
    const successful = orderResponses.filter((r: any) => r.result !== null);

    if (successful.length === 0) {
      return c.json(errorResponse('ORDER_FAILED', 'All broker orders failed'), 500);
    }

    // Insert Portfolio
    const pfResult = await c.env.DB.prepare(`
            INSERT INTO portfolios (user_id, strategy_id, status, capital_allocated, current_value)
            VALUES (?, ?, 'active', ?, ?)
        `).bind(session.user_id, body.strategy_id, body.amount, body.amount).run();

    // Generate UUID ID
    const newId = crypto.randomUUID();
    await c.env.DB.prepare(`
            UPDATE portfolios SET id = ? WHERE rowid = ?
        `).bind(newId, pfResult.meta.last_row_id).run();

    // Save Holdings
    for (const r of successful) {
      const o = r.order;
      // Find ticker from symbol 
      const ticker = Object.keys(brokerInfo).find(k => brokerInfo[k]?.brokerSymbol === o.tradingsymbol) || o.tradingsymbol;
      const price = quotes[ticker]?.last_price || 0;

      await c.env.DB.prepare(`
                INSERT INTO portfolio_holdings (portfolio_id, ticker, quantity, avg_buy_price, current_price, weight)
                VALUES (?, ?, ?, ?, ?, ?)
            `).bind(newId, ticker, o.quantity, price, price, 0).run();
    }

    return c.json(successResponse({
      message: `Deployed via ${brokerType}! ${successful.length} orders placed.`,
      portfolio_id: newId
    }));

  } catch (error) {
    console.error(error);
    return c.json(errorResponse('EXECUTION_ERROR', (error as Error).message), 500);
  }
});

// GET /api/portfolio/:id
portfolio.get('/:id', async (c) => {
  const id = c.req.param('id');
  try {
    const portfolio = await c.env.DB.prepare('SELECT * FROM portfolios WHERE id = ?').bind(id).first();
    if (!portfolio) return c.json(errorResponse('NOT_FOUND', 'Portfolio not found'), 404);
    const holdings = await c.env.DB.prepare('SELECT * FROM portfolio_holdings WHERE portfolio_id = ?').bind(id).all();
    return c.json(successResponse({ portfolio, holdings: holdings.results }));
  } catch (error) {
    return c.json(errorResponse('DB_ERROR', 'Failed to fetch details'), 500);
  }
});

// POST /api/portfolio/:id/rebalance
// REAL Rebalance Logic
portfolio.post('/:id/rebalance', async (c) => {
  const id = c.req.param('id');
  const session = c.get('session');

  try {
    // 1. Get Portfolio
    const portfolio = await c.env.DB.prepare('SELECT * FROM portfolios WHERE id = ?').bind(id).first();
    if (!portfolio) return c.json(errorResponse('NOT_FOUND', 'Portfolio not found'), 404);

    // 2. Broker Connection
    let brokerAccountId = c.req.header('X-Active-Broker-ID') ? parseInt(c.req.header('X-Active-Broker-ID')!) : null;
    if (!brokerAccountId) {
      const acc = await c.env.DB.prepare('SELECT id FROM broker_accounts WHERE user_id = ? AND is_connected = 1 AND is_active = 1 LIMIT 1').bind(session.user_id).first<{ id: number }>();
      brokerAccountId = acc?.id || null;
    }

    const brokerClient = await getBrokerClient(c, brokerAccountId!);
    if (!brokerClient) return c.json(errorResponse('AUTH_ERROR', 'Broker connection failed'), 401);
    const { client, brokerType } = brokerClient;

    // 3. Get Current Holdings (DB)
    const currentHoldings = await c.env.DB.prepare('SELECT * FROM portfolio_holdings WHERE portfolio_id = ?').bind(id).all<{ ticker: string, quantity: number }>();

    // 4. Get Strategy Signal
    const version = await c.env.DB.prepare('SELECT code_content FROM strategy_versions WHERE strategy_id = ? ORDER BY created_at DESC LIMIT 1').bind(portfolio.strategy_id).first<{ code_content: string }>();
    const signal = await strategyEngine.generateSignal(version!.code_content, new Date().toISOString().split('T')[0]);
    if (signal.status === 'failed') return c.json(errorResponse('EXECUTION_ERROR', signal.message), 400);
    const targetWeights = signal.target_weights; // {"NIFTYBEES.NS": 0.5}

    // 5. Calculate Diff (Orders)
    // Need Prices
    const allTickers = new Set([...currentHoldings.results.map(h => h.ticker), ...Object.keys(targetWeights)]);
    const brokerInfo = await getBrokerStockInfo(c, Array.from(allTickers), brokerType);

    let quotes: Record<string, number> = {};
    const validTickers = Array.from(allTickers);
    if (validTickers.length > 0) {
      if (brokerType === 'angelone') {
        const keys = validTickers.map(t => {
          const info = brokerInfo[t];
          if (!info) return null;
          return { exchange: info.exchange, symboltoken: info.token, tradingsymbol: info.brokerSymbol };
        }).filter(k => k !== null);
        // @ts-ignore
        const q = await client.getLTP(keys);
        for (const t of validTickers) {
          const info = brokerInfo[t];
          if (info && q[`${info.exchange}:${info.brokerSymbol}`]) quotes[t] = q[`${info.exchange}:${info.brokerSymbol}`].last_price;
        }
      } else {
        const keys = validTickers.map(t => {
          const info = brokerInfo[t];
          return info ? `${info.exchange}:${info.brokerSymbol}` : null;
        }).filter(k => k !== null);
        // @ts-ignore
        const q = await client.getLTP(keys);
        for (const t of validTickers) {
          const info = brokerInfo[t];
          if (info && q[`${info.exchange}:${info.brokerSymbol}`]) quotes[t] = q[`${info.exchange}:${info.brokerSymbol}`].last_price;
        }
      }
    }

    const capital = portfolio.current_value as number;
    const orders: any[] = [];
    const operations: Promise<any>[] = [];

    // A. Sell Logic (Reduce or Exit)
    for (const h of currentHoldings.results) {
      const targetW = targetWeights[h.ticker] || 0;
      const price = quotes[h.ticker] || 0;
      if (price === 0) continue;

      const currentVal = h.quantity * price;
      const targetVal = capital * targetW;

      // If we have more than target, Sell
      if (currentVal > targetVal + (price)) {
        const diffVal = currentVal - targetVal;
        const qtyToSell = Math.floor(diffVal / price);
        if (qtyToSell > 0) {
          const info = brokerInfo[h.ticker];
          if (info) {
            orders.push({
              tradingsymbol: info.brokerSymbol,
              symboltoken: info.token,
              exchange: info.exchange,
              transaction_type: 'SELL',
              order_type: 'MARKET',
              quantity: qtyToSell,
              product: 'CNX',
              validity: 'DAY'
            });
            // Queue DB Update (Decrement)
            operations.push(c.env.DB.prepare('UPDATE portfolio_holdings SET quantity = quantity - ? WHERE portfolio_id = ? AND ticker = ?').bind(qtyToSell, id, h.ticker));
          }
        }
      }
    }

    // B. Buy Logic (Add or Increase)
    for (const [ticker, weight] of Object.entries(targetWeights)) {
      const h = currentHoldings.results.find(x => x.ticker === ticker);
      const currentQty = h ? h.quantity : 0;
      const price = quotes[ticker] || 0;
      if (price === 0) continue;

      const targetQty = Math.floor((capital * weight) / price);

      if (targetQty > currentQty) {
        const qtyToBuy = targetQty - currentQty;
        if (qtyToBuy > 0) {
          const info = brokerInfo[ticker];
          if (info) {
            orders.push({
              tradingsymbol: info.brokerSymbol,
              symboltoken: info.token,
              exchange: info.exchange,
              transaction_type: 'BUY',
              order_type: 'MARKET',
              quantity: qtyToBuy,
              product: 'CNX',
              validity: 'DAY'
            });
            // Queue DB Update (Increment or Insert)
            if (h) {
              operations.push(c.env.DB.prepare('UPDATE portfolio_holdings SET quantity = quantity + ? WHERE portfolio_id = ? AND ticker = ?').bind(qtyToBuy, id, ticker));
            } else {
              operations.push(c.env.DB.prepare(`
                                   INSERT INTO portfolio_holdings (portfolio_id, ticker, quantity, avg_buy_price, current_price, weight)
                                   VALUES (?, ?, ?, ?, ?, ?)
                               `).bind(id, ticker, qtyToBuy, price, price, weight));
            }
          }
        }
      }
    }

    // Execute Orders
    if (orders.length > 0) {
      // @ts-ignore
      const responses = await client.placeMultipleOrders(orders);

      const successful = responses.filter((r: any) => r.result !== null);
      if (successful.length > 0) {
        await c.env.DB.batch(operations);
        return c.json(successResponse({ message: `Rebalanced via ${brokerType}! ${successful.length} orders placed.` }));
      } else {
        return c.json(errorResponse('ORDER_FAILED', 'All rebalance orders failed'), 500);
      }
    } else {
      return c.json(successResponse({ message: 'Portfolio already balanced.' }));
    }

  } catch (error) {
    console.error(error);
    return c.json(errorResponse('EXECUTION_ERROR', (error as Error).message), 500);
  }
});

export default portfolio;
