
import { Hono } from 'hono';

const portfolioUI = new Hono();

portfolioUI.get('/portfolio', (c) => {
    return c.html(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>My Portfolio - OpenCase</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet">
    <script src="https://cdnjs.cloudflare.com/ajax/libs/axios/1.6.2/axios.min.js"></script>
</head>
<body class="bg-gray-50 text-gray-900 font-sans">
    <!-- Navbar -->
    <nav class="bg-white shadow-sm border-b border-gray-200">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="flex justify-between h-16">
                <div class="flex">
                    <div class="flex-shrink-0 flex items-center">
                         <a href="/marketplace" class="text-xl font-bold text-blue-600">OpenCase</a>
                    </div>
                    <div class="hidden sm:ml-6 sm:flex sm:space-x-8">
                         <a href="/marketplace" class="border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">Marketplace</a>
                         <a href="/dashboard/portfolio" class="border-blue-500 text-gray-900 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">My Portfolio</a>
                    </div>
                </div>
                 <div class="flex items-center space-x-4">
                    <button onclick="logout()" class="text-gray-500 hover:text-gray-700">
                        <i class="fas fa-sign-out-alt"></i>
                    </button>
                </div>
            </div>
        </div>
    </nav>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 class="text-2xl font-bold text-gray-900 mb-6">My Investments</h1>
        
        <!-- Portfolio List -->
        <div id="portfolioList" class="space-y-6">
            <!-- Loading -->
            <div class="text-center py-10">
                <i class="fas fa-spinner fa-spin text-gray-400 text-2xl"></i>
            </div>
        </div>
    </div>

    <!-- Rebalance/Details Modal -->
    <div id="holdingsModal" class="hidden fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
        <div class="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 shadow-lg rounded-md bg-white">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-xl font-bold" id="holdingsTitle">Holdings</h3>
                <button onclick="closeModal()" class="text-gray-500 hover:text-gray-700">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            
            <div id="holdingsContent"></div>
            
            <div class="mt-6 flex justify-end">
                <button id="rebalanceBtn" class="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 flex items-center">
                    <i class="fas fa-sync-alt mr-2"></i> Rebalance Now
                </button>
            </div>
        </div>
    </div>

    <script>
        const sessionId = localStorage.getItem('user_session_id') || localStorage.getItem('sessionId');
        if (!sessionId) window.location.href = '/login';

        let currentPortfolioId = null;

        async function fetchPortfolios() {
            try {
                const response = await axios.get('/api/portfolio', {
                    headers: { 'X-Session-ID': sessionId }
                });
                
                if (response.data.success) {
                    renderPortfolios(response.data.data);
                }
            } catch (error) {
                console.error(error);
                document.getElementById('portfolioList').innerHTML = '<p class="text-red-500">Failed to load investments.</p>';
            }
        }

        function renderPortfolios(portfolios) {
            const container = document.getElementById('portfolioList');
            if (portfolios.length === 0) {
                container.innerHTML = '<p class="text-gray-500">No investments yet. Go to Marketplace to invest.</p>';
                return;
            }

            container.innerHTML = portfolios.map(p => \`
                <div class="bg-white shadow rounded-lg p-6 border border-gray-200">
                    <div class="flex justify-between items-center">
                        <div>
                            <h3 class="text-lg font-medium text-gray-900">\${p.strategy_name}</h3>
                            <p class="text-sm text-gray-500">Invested: ₹\${p.capital_allocated}</p>
                        </div>
                        <div class="text-right">
                            <p class="text-2xl font-bold text-gray-900">₹\${p.current_value || p.capital_allocated}</p>
                            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                Active
                            </span>
                        </div>
                    </div>
                    <div class="mt-4 flex justify-end space-x-3 border-t pt-4">
                        <button onclick="viewHoldings('\${p.id}', '\${p.strategy_name}')" class="text-blue-600 hover:text-blue-800 text-sm font-medium">
                            View Holdings & Rebalance
                        </button>
                    </div>
                </div>
            \`).join('');
        }

        async function viewHoldings(id, name) {
            currentPortfolioId = id;
            document.getElementById('holdingsTitle').textContent = name + ' - Holdings';
            document.getElementById('holdingsModal').classList.remove('hidden');
            document.getElementById('holdingsContent').innerHTML = '<p class="text-center"><i class="fas fa-spinner fa-spin"></i> Loading...</p>';
            
            try {
                const response = await axios.get(\`/api/portfolio/\${id}\`, {
                    headers: { 'X-Session-ID': sessionId }
                });

                if (response.data.success) {
                    renderHoldingsTable(response.data.data.holdings);
                    
                    // Setup Rebalance Button
                    const btn = document.getElementById('rebalanceBtn');
                    btn.onclick = () => handleRebalance(id);
                }
            } catch (error) {
                 document.getElementById('holdingsContent').innerHTML = '<p class="text-red-500">Error loading holdings.</p>';
            }
        }

        function renderHoldingsTable(holdings) {
            if (holdings.length === 0) {
                document.getElementById('holdingsContent').innerHTML = '<p class="text-gray-500 text-center py-4">No holdings yet. Click Rebalance to initialize.</p>';
                return;
            }

            const html = \`
                <table class="min-w-full divide-y divide-gray-200">
                    <thead class="bg-gray-50">
                        <tr>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ticker</th>
                            <th class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Qty</th>
                            <th class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                            <th class="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Weight</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200">
                        \${holdings.map(h => \`
                            <tr>
                                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">\${h.ticker}</td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-right">\${h.quantity}</td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-right">₹\${h.current_price}</td>
                                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-right">\${(h.weight * 100).toFixed(1)}%</td>
                            </tr>
                        \`).join('')}
                    </tbody>
                </table>
            \`;
            document.getElementById('holdingsContent').innerHTML = html;
        }

        async function handleRebalance(id) {
            if(!confirm('This will sell non-compliant stocks and buy target stocks based on the latest strategy signal. Proceed?')) return;

            const btn = document.getElementById('rebalanceBtn');
            const originalText = btn.innerHTML;
            btn.disabled = true;
            btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Rebalancing... (Calling Python Engine)';

            try {
                const response = await axios.post(\`/api/portfolio/\${id}/rebalance\`, {}, {
                    headers: { 'X-Session-ID': sessionId }
                });

                if (response.data.success) {
                    alert('Rebalance Successful! Portfolio updated.');
                    // Reload holdings
                    viewHoldings(id, document.getElementById('holdingsTitle').textContent.split(' - ')[0]);
                }
            } catch (error) {
                console.error(error);
                alert('Rebalance failed: ' + (error.response?.data?.error?.message || error.message));
            } finally {
                btn.disabled = false;
                btn.innerHTML = originalText;
            }
        }

        function closeModal() {
            document.getElementById('holdingsModal').classList.add('hidden');
        }

        function logout() {
            localStorage.removeItem('user_session_id');
            window.location.href = '/';
        }

        fetchPortfolios();
    </script>
</body>
</html>
    `);
});

export default portfolioUI;
