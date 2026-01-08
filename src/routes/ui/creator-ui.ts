import { Hono } from 'hono';
import type { Bindings, Variables } from '../../types';

const creatorUI = new Hono<{ Bindings: Bindings; Variables: Variables }>();

creatorUI.get('/dashboard', (c) => {
    return c.html(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Creator Dashboard - OpenCase</title>
    <link rel="icon" type="image/svg+xml" href="/static/logo.svg">
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
</head>
<body class="bg-gray-100 min-h-screen">
    <nav class="bg-white shadow-sm sticky top-0 z-40">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="flex justify-between h-16 items-center">
                <div class="flex items-center space-x-2">
                    <img src="/static/logo.svg" alt="OpenCase" class="w-8 h-8">
                    <span class="text-lg font-bold text-gray-900">Creator Studio</span>
                </div>
                <div class="flex items-center space-x-4">
                    <a href="/marketplace" class="text-gray-600 hover:text-indigo-600">Marketplace</a>
                    <a href="/dashboard" class="text-gray-600 hover:text-indigo-600">Back to App</a>
                </div>
            </div>
        </div>
    </nav>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div class="flex justify-between items-center mb-8">
            <h1 class="text-2xl font-bold text-gray-900">My Strategies</h1>
            <button onclick="document.getElementById('uploadModal').classList.remove('hidden')" class="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700">
                <i class="fas fa-plus mr-2"></i>New Strategy
            </button>
        </div>

        <!-- Strategy List -->
        <div id="strategiesList" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <!-- Loading -->
            <div class="col-span-3 text-center py-10">
                <i class="fas fa-spinner fa-spin text-3xl text-gray-400"></i>
            </div>
        </div>
    </div>

    <!-- Upload Modal -->
    <div id="uploadModal" class="fixed inset-0 bg-black bg-opacity-50 hidden items-center justify-center z-50">
        <div class="bg-white rounded-xl p-8 max-w-2xl w-full mx-4">
            <div class="flex justify-between items-center mb-6">
                <h3 class="text-xl font-bold">New Strategy</h3>
                <button onclick="document.getElementById('uploadModal').classList.add('hidden')" class="text-gray-400 hover:text-gray-600">
                    <i class="fas fa-times"></i>
                </button>
            </div>
            <form onsubmit="handleUpload(event)">
                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Strategy Name</label>
                    <input type="text" id="stratName" required class="w-full px-4 py-2 border border-gray-300 rounded-lg">
                </div>
                <div class="mb-4">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Description</label>
                    <textarea id="stratDesc" class="w-full px-4 py-2 border border-gray-300 rounded-lg h-24"></textarea>
                </div>
                <div class="mb-6">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Python Code</label>
                    <textarea id="stratCode" required class="w-full px-4 py-2 border border-gray-300 rounded-lg h-64 font-mono text-sm bg-gray-50" placeholder="class Strategy:\n    def initialize(self):\n        pass\n    def next(self, data):\n        pass"></textarea>
                </div>
                <button type="submit" class="w-full bg-indigo-600 text-white py-3 rounded-lg hover:bg-indigo-700">Upload Strategy</button>
            </form>
        </div>
    </div>

    <script>
        // Global Error Handler
        window.onerror = function(msg, url, line, col, error) {
            alert('Global Script Error: ' + msg + '\\nLine: ' + line);
            return false;
        };

        const sessionId = localStorage.getItem('user_session_id') || localStorage.getItem('sessionId');

        async function loadStrategies() {
            const list = document.getElementById('strategiesList');
            if (!list) return;

            if (!sessionId) {
                 list.innerHTML = '<div class="col-span-3 text-center text-red-500">No session found. Please login.</div>';
                 return;
            }

            try {
                const res = await fetch('/api/creator/strategies', {
                    headers: { 'X-Session-ID': sessionId }
                });

                if (!res.ok) {
                    throw new Error(\`HTTP \${res.status} \${res.statusText}\`);
                }

                const data = await res.json();
                const strategies = data.data;
                
                if (strategies.length === 0) {
                    list.innerHTML = '<div class="col-span-3 text-center text-gray-500">No strategies yet. Create one!</div>';
                    return;
                }

                list.innerHTML = strategies.map(s => \`
                    <div class="bg-white rounded-xl shadow-sm p-6">
                        <div class="flex justify-between items-start mb-4">
                            <h3 class="text-lg font-bold">\${s.name}</h3>
                            <span class="px-2 py-1 rounded text-xs font-medium \${getStatusColor(s.status)}">\${s.status}</span>
                        </div>
                        <p class="text-gray-600 text-sm mb-4 line-clamp-2">\${s.description}</p>
                        <div class="flex justify-between items-center pt-4 border-t">
                            <div class="flex space-x-3">
                                <button onclick="runBacktest(\${s.id})" class="text-indigo-600 hover:text-indigo-800 text-sm font-medium">Backtest</button>
                                \${(s.status === 'draft' || s.status === 'rejected') ? 
                                    \`<button onclick="submitForApproval(\${s.id})" class="text-blue-600 hover:text-blue-800 text-sm font-medium">Submit</button>\` : ''}
                                \${s.status === 'live' && s.visibility !== 'public' ? 
                                    \`<button onclick="toggleVisibility(\${s.id}, 'public')" class="text-green-600 hover:text-green-800 text-sm font-medium">Publish</button>\` : ''}
                                \${s.visibility === 'public' ? 
                                    \`<button onclick="toggleVisibility(\${s.id}, 'private')" class="text-red-600 hover:text-red-800 text-sm font-medium">Unpublish</button>\` : ''}
                            </div>
                            <span class="text-xs text-gray-400">\${new Date(s.created_at).toLocaleDateString()}</span>
                        </div>
                    </div>
                \`).join('');
            } catch (err) {
                console.error('Fetch Error:', err);
                list.innerHTML = \`<div class="col-span-3 text-center text-red-500 py-10">
                    <i class="fas fa-exclamation-circle text-2xl mb-2"></i><br>
                    Failed to load strategies.<br>
                    <span class="text-sm text-gray-400">\${err.message}</span>
                </div>\`;
            }
        }

        function getStatusColor(status) {
            const map = {
                'draft': 'bg-gray-100 text-gray-800',
                'pending_approval': 'bg-yellow-100 text-yellow-800',
                'live': 'bg-green-100 text-green-800',
                'rejected': 'bg-red-100 text-red-800'
            };
            return map[status] || 'bg-gray-100';
        }

        async function handleUpload(e) {
            e.preventDefault();
            const btn = e.target.querySelector('button[type="submit"]');
            btn.disabled = true;
            btn.innerText = 'Uploading...';
            
            try {
                const res = await fetch('/api/creator/strategies', {
                    method: 'POST',
                    headers: { 
                        'Content-Type': 'application/json',
                        'X-Session-ID': sessionId 
                    },
                    body: JSON.stringify({
                        name: document.getElementById('stratName').value,
                        description: document.getElementById('stratDesc').value,
                        code: document.getElementById('stratCode').value
                    })
                });

                if (!res.ok) throw new Error(await res.text());

                document.getElementById('uploadModal').classList.add('hidden');
                loadStrategies();
                alert('Strategy uploaded!');
            } catch (err) {
                alert('Upload failed: ' + err.message);
            } finally {
                btn.disabled = false;
                btn.innerText = 'Upload Strategy';
            }
        }

        async function runBacktest(id) {
            if(!confirm('Start backtest simulation for this strategy?')) return;
            try {
                const res = await fetch(\`/api/creator/strategies/\${id}/backtest\`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-Session-ID': sessionId },
                    body: JSON.stringify({ start_date: '2023-01-01' })
                });

                const data = await res.json();
                if (!res.ok) {
                    let msg = data.error?.message || 'Backtest failed';
                    if (data.error?.traceback) msg += '\\n\\n' + data.error.traceback;
                    throw new Error(msg);
                }
                
                alert(\`Backtest Completed! CAGR: \${data.data.metrics.cagr}%\`);
            } catch(err) {
                alert('Backtest failed:\\n' + err.message);
            }
        }

        async function toggleVisibility(id, state) {
            if (!confirm(\`Are you sure you want to make this strategy \${state}?\`)) return;
            try {
                const res = await fetch(\`/api/creator/strategies/\${id}\`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', 'X-Session-ID': sessionId },
                    body: JSON.stringify({ visibility: state })
                });
                if (!res.ok) throw new Error('Failed');
                loadStrategies();
            } catch (err) {
                alert('Failed to update visibility');
            }
        }

        async function submitForApproval(id) {
            if (!confirm('Submit this strategy for Admin approval? You cannot edit it while it is pending.')) return;
            try {
                 const res = await fetch(\`/api/creator/strategies/\${id}\`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', 'X-Session-ID': sessionId },
                    body: JSON.stringify({ status: 'pending_approval' })
                });
                if (!res.ok) throw new Error('Failed');
                loadStrategies();
                alert('Strategy submitted for approval!');
            } catch (err) {
                alert('Failed to submit strategy');
            }
        }

        // Initialize
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', loadStrategies);
        } else {
            loadStrategies();
        }
    </script>
</body>
</html>
  `);
});

export default creatorUI;
