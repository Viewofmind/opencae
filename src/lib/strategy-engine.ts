export class StrategyEngineClient {
    private baseUrl: string;

    constructor(baseUrl: string = 'http://127.0.0.1:8000') {
        this.baseUrl = baseUrl;
    }

    async runBacktest(strategyCode: string, params: any, startDate: string, endDate?: string) {
        try {
            const response = await fetch(`${this.baseUrl}/backtest`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    strategy_code: strategyCode,
                    params: params || {},
                    start_date: startDate,
                    end_date: endDate,
                }),
            });

            if (!response.ok) {
                throw new Error(`Strategy Engine Error: ${response.statusText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Failed to run backtest:', error);
            throw error;
        }
    }

    async generateSignal(strategyCode: string, date: string) {
        try {
            const response = await fetch(`${this.baseUrl}/signal`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    strategy_code: strategyCode,
                    date: date
                }),
            });

            if (!response.ok) {
                throw new Error(`Signal Generation Error: ${response.statusText}`);
            }
            return await response.json();
        } catch (error) {
            console.error('Failed to generate signal:', error);
            throw error;
        }
    }
}

export const strategyEngine = new StrategyEngineClient();
