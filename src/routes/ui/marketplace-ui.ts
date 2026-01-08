import { Hono } from 'hono';

const marketplaceUI = new Hono();

marketplaceUI.get('/marketplace', (c) => {
    return c.html(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Strategy Marketplace - OpenCase</title>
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
                        <span class="text-xl font-bold text-blue-600">OpenCase</span>
                    </div>
                    <div class="hidden sm:ml-6 sm:flex sm:space-x-8">
                        <a href="/dashboard" class="border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">Dashboard</a>
                        <a href="/marketplace" class="border-blue-500 text-gray-900 inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium">Marketplace</a>
                    </div>
                </div>
                <div class="flex items-center space-x-4">
                    <a href="/creator/dashboard" class="text-sm font-medium text-gray-500 hover:text-gray-900">Creator Studio</a>
                    <button onclick="logout()" class="text-gray-500 hover:text-gray-700">
                        <i class="fas fa-sign-out-alt"></i>
                    </button>
                </div>
            </div>
        </div>
    </nav>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div class="text-center mb-12">
            <h1 class="text-3xl font-extrabold text-gray-900 sm:text-4xl">
                Strategy Marketplace
            </h1>
            <p class="mt-3 max-w-2xl mx-auto text-xl text-gray-500 sm:mt-4">
                Discover and subscribe to top-performing algorithmic strategies.
            </p>
        </div>

        <!-- Strategy Grid -->
        <div id="strategyGrid" class="grid gap-6 lg:grid-cols-3 md:grid-cols-2 grid-cols-1">
            <!-- Loading State -->
            <div class="col-span-full text-center py-12 text-gray-500">
                <i class="fas fa-spinner fa-spin fa-2x mb-4"></i>
                <p>Loading market data...</p>
            </div>
        </div>
    </div>

    <!-- Strategy Details Modal -->
    <div id="detailsModal" class="hidden fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
        <div class="relative top-20 mx-auto p-5 border w-11/12 md:w-2/3 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div class="mt-3">
                <div class="flex justify-between items-start mb-4">
                    <h3 class="text-2xl font-bold text-gray-900" id="modalTitle">Strategy Name</h3>
                    <button onclick="closeModal()" class="text-gray-400 hover:text-gray-500">
                        <i class="fas fa-times text-xl"></i>
                    </button>
                </div>
                <div class="mt-2 px-2 py-4">
                    <div class="flex items-center mb-6">
                        <img class="h-10 w-10 rounded-full bg-gray-200" src="https://ui-avatars.com/api/?name=Creator" id="modalCreatorAvatar" alt="">
                        <div class="ml-3">
                            <p class="text-sm font-medium text-gray-900" id="modalCreatorName">Creator Name</p>
                            <p class="text-xs text-gray-500">Verified Author</p>
                        </div>
                    </div>
                    
                    <p class="text-sm text-gray-500 mb-6" id="modalDescription">Description goes here...</p>
                    
                    <div class="grid grid-cols-3 gap-4 mb-6 bg-gray-50 p-4 rounded-lg">
                        <div class="text-center">
                            <span class="block text-xs font-medium text-gray-500">CAGR</span>
                            <span class="block text-xl font-bold text-green-600" id="modalCagr">0%</span>
                        </div>
                        <div class="text-center border-l border-gray-200">
                            <span class="block text-xs font-medium text-gray-500">Max Drawdown</span>
                            <span class="block text-xl font-bold text-red-600" id="modalDrawdown">0%</span>
                        </div>
                        <div class="text-center border-l border-gray-200">
                            <span class="block text-xs font-medium text-gray-500">Win Rate</span>
                            <span class="block text-xl font-bold text-blue-600" id="modalWinRate">0%</span>
                        </div>
                    </div>

                    <div class="mt-8 flex justify-end">
                        <button onclick="closeModal()" class="mr-3 px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-300">
                            Close
                        </button>
                        <button class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed">
                            Subscribe (Coming Soon)
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <!-- Invest Modal -->
    <div id="investModal" class="hidden fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-[60]">
        <div class="relative top-32 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <h3 class="text-lg font-bold text-gray-900 mb-4">Invest in Strategy</h3>
            <p class="text-sm text-gray-500 mb-4">Deploy capital to automate trading for this strategy.</p>
            
            <form id="investForm" onsubmit="handleInvest(event)">
                <input type="hidden" id="investStrategyId">
                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Capital Amount (₹)</label>
                    <input type="number" id="investAmount" required min="1000" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500" placeholder="e.g. 50000">
                </div>
                
                <div class="flex justify-end space-x-3">
                    <button type="button" onclick="closeInvestModal()" class="px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200">Cancel</button>
                    <button type="submit" id="investSubmitBtn" class="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700">Deploy Now</button>
                </div>
            </form>
        </div>
    </div>

    <script>
        // Check Auth
        const sessionId = localStorage.getItem('user_session_id') || localStorage.getItem('sessionId');
        if (!sessionId) {
            window.location.href = '/login';
        }

        async function fetchStrategies() {
            try {
                const response = await axios.get('/api/marketplace/strategies', {
                    headers: { 'X-Session-ID': sessionId }
                });

                if (response.data.success) {
                    renderStrategies(response.data.data);
                } else {
                    document.getElementById('strategyGrid').innerHTML = '<p class="text-center col-span-full text-red-500">Failed to load strategies</p>';
                }
            } catch (error) {
                console.error('Error:', error);
                document.getElementById('strategyGrid').innerHTML = '<p class="text-center col-span-full text-red-500">Error loading strategies</p>';
            }
        }

        function renderStrategies(strategies) {
            const grid = document.getElementById('strategyGrid');
            
            if (strategies.length === 0) {
                grid.innerHTML = \`
                    <div class="col-span-full text-center py-16 bg-white rounded-lg border-2 border-dashed border-gray-300">
                        <i class="fas fa-search text-gray-400 text-4xl mb-4"></i>
                        <h3 class="text-lg font-medium text-gray-900">No active strategies found</h3>
                        <p class="mt-1 text-sm text-gray-500">Check back later for new releases.</p>
                    </div>
                \`;
                return;
            }

            grid.innerHTML = strategies.map(strategy => \`
                <div class="bg-white overflow-hidden shadow rounded-lg hover:shadow-md transition-shadow duration-300 flex flex-col h-full">
                    <div class="px-4 py-5 sm:p-6 flex-grow">
                        <div class="flex justify-between items-start">
                            <h3 class="text-lg leading-6 font-medium text-gray-900 truncate" title="\${strategy.name}">
                                \${strategy.name}
                            </h3>
                            <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                Live
                            </span>
                        </div>
                        
                        <div class="mt-2 flex items-center text-sm text-gray-500">
                            <i class="fas fa-user-circle mr-1.5 text-gray-400"></i>
                            \${strategy.creator_name || 'Anonymous'}
                        </div>

                        <p class="mt-3 text-sm text-gray-500 line-clamp-3 h-12">
                            \${strategy.description || 'No description provided.'}
                        </p>

                        <div class="mt-5 grid grid-cols-2 gap-4 border-t border-gray-100 pt-4">
                            <div>
                                <dt class="text-xs font-medium text-gray-500">CAGR</dt>
                                <dd class="mt-1 text-lg font-semibold text-green-600">\${strategy.cagr ? strategy.cagr.toFixed(2) + '%' : 'N/A'}</dd>
                            </div>
                            <div class="text-right">
                                <dt class="text-xs font-medium text-gray-500">Max DD</dt>
                                <dd class="mt-1 text-lg font-semibold text-red-600">\${strategy.max_drawdown ? strategy.max_drawdown.toFixed(2) + '%' : 'N/A'}</dd>
                            </div>
                        </div>
                    </div>
                    <div class="bg-gray-50 px-4 py-4 sm:px-6 mt-auto flex space-x-2">
                         <button onclick="viewDetails(\${strategy.id})" class="flex-1 inline-flex justify-center items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50">
                            Details
                        </button>
                        <button onclick="openInvestModal(\${strategy.id})" class="flex-1 inline-flex justify-center items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700">
                            Invest
                        </button>
                    </div>
                </div>
            \`).join('');
        }

        async function viewDetails(id) {
            try {
                // Show modal first with loading state if needed, or wait for fetch
                const response = await axios.get(\`/api/marketplace/strategies/\${id}\`, {
                    headers: { 'X-Session-ID': sessionId }
                });

                if (response.data.success) {
                    const strategy = response.data.data.strategy;
                    
                    document.getElementById('modalTitle').textContent = strategy.name;
                    document.getElementById('modalDescription').textContent = strategy.description || 'No description.';
                    document.getElementById('modalCreatorName').textContent = strategy.creator_name || 'Anonymous';
                    document.getElementById('modalCreatorAvatar').src = \`https://ui-avatars.com/api/?name=\${encodeURIComponent(strategy.creator_name || 'A')}\`;
                    
                    document.getElementById('modalCagr').textContent = strategy.cagr ? strategy.cagr.toFixed(2) + '%' : 'N/A';
                    document.getElementById('modalDrawdown').textContent = strategy.max_drawdown ? strategy.max_drawdown.toFixed(2) + '%' : 'N/A';
                    document.getElementById('modalWinRate').textContent = strategy.win_rate ? strategy.win_rate.toFixed(2) + '%' : 'N/A';

                    // Update Main CTA in Details Modal
                    const subscribeBtn = document.querySelector('#detailsModal button.bg-blue-600');
                    subscribeBtn.textContent = 'Invest Now';
                    subscribeBtn.onclick = () => {
                        closeModal();
                        openInvestModal(strategy.id);
                    };
                    subscribeBtn.disabled = false;

                    document.getElementById('detailsModal').classList.remove('hidden');
                }
            } catch (error) {
                console.error('Error fetching details:', error);
                alert('Failed to load strategy details.');
            }
        }

        function closeModal() {
            document.getElementById('detailsModal').classList.add('hidden');
        }

        function openInvestModal(strategyId) {
            document.getElementById('investStrategyId').value = strategyId;
            document.getElementById('investModal').classList.remove('hidden');
        }

        function closeInvestModal() {
            document.getElementById('investModal').classList.add('hidden');
        }

        async function handleInvest(e) {
            e.preventDefault();
            const btn = document.getElementById('investSubmitBtn');
            btn.disabled = true;
            btn.textContent = 'Processing...';

            const strategyId = document.getElementById('investStrategyId').value;
            const amount = document.getElementById('investAmount').value;

            try {
                const response = await axios.post('/api/portfolio/invest', {
                    strategy_id: strategyId,
                    amount: parseFloat(amount)
                }, {
                    headers: { 'X-Session-ID': sessionId }
                });

                if (response.data.success) {
                    alert('Investment created successfully!');
                    closeInvestModal();
                    // Optional: Redirect to portfolio dashboard (which we will build next)
                     window.location.href = '/dashboard/portfolio'; 
                }
            } catch (error) {
                console.error('Investment failed:', error);
                alert('Investment failed: ' + (error.response?.data?.error?.message || error.message));
            } finally {
                btn.disabled = false;
                btn.textContent = 'Deploy Now';
            }
        }

        function logout() {
            localStorage.removeItem('sessionId');
            window.location.href = '/login';
        }

        // Close modal on outside click
        window.onclick = function(event) {
            const modal = document.getElementById('detailsModal');
            const investModal = document.getElementById('investModal');
            if (event.target == modal) {
                closeModal();
            }
            if (event.target == investModal) {
                closeInvestModal();
            }
        }

        fetchStrategies();
    </script>
</body>
</html>
    `);
});

export default marketplaceUI;
