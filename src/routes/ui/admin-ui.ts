import { Hono } from 'hono';
import type { Bindings, Variables } from '../../types';

const adminUI = new Hono<{ Bindings: Bindings; Variables: Variables }>();

adminUI.get('/dashboard', (c) => {
    return c.html(`
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Admin Dashboard - OpenCase</title>
    <link rel="icon" type="image/svg+xml" href="/static/logo.svg">
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
</head>
<body class="bg-gray-100 min-h-screen">
    <nav class="bg-gray-900 shadow-sm sticky top-0 z-40">
        <div class="max-w-7xl mx-auto px-4">
            <div class="flex justify-between h-16 items-center">
                <div class="flex items-center space-x-2">
                    <span class="text-xl font-bold text-white">OpenCase Admin</span>
                </div>
                <div class="flex items-center space-x-4">
                    <a href="/dashboard" class="text-gray-300 hover:text-white">Main App</a>
                </div>
            </div>
        </div>
    </nav>

    <div class="max-w-7xl mx-auto px-4 py-8">
        <h1 class="text-2xl font-bold text-gray-900 mb-6">Pending Approvals</h1>
        
        <div id="approvalsList" class="bg-white rounded-xl shadow-sm overflow-hidden">
            <div class="p-6 text-center text-gray-500">
                <i class="fas fa-spinner fa-spin mr-2"></i>Loading...
            </div>
        </div>
    </div>

    <script>
        const sessionId = localStorage.getItem('user_session_id');

        async function loadPending() {
            try {
                const res = await axios.get('/api/admin/strategies/pending', {
                    headers: { 'X-Session-ID': sessionId }
                });
                
                const list = document.getElementById('approvalsList');
                if (res.data.data.length === 0) {
                    list.innerHTML = '<div class="p-10 text-center text-gray-500">No strategies pending approval.</div>';
                    return;
                }

                list.innerHTML = '<div class="divide-y">' + res.data.data.map(s => \`
                    <div class="p-6 flex items-center justify-between">
                        <div>
                            <h3 class="text-lg font-bold">\${s.name} <span class="text-sm font-normal text-gray-500">by \${s.owner_name}</span></h3>
                            <p class="text-gray-600 text-sm mt-1">\${s.description}</p>
                            <div class="mt-2 flex space-x-4 text-xs text-gray-400">
                                <span>Version: \${s.version_tag || 'v1.0'}</span>
                                <span>Created: \${new Date(s.created_at).toLocaleDateString()}</span>
                            </div>
                        </div>
                        <div class="flex space-x-2">
                            <button onclick="updateStatus(\${s.id}, 'live')" class="bg-green-100 text-green-700 px-4 py-2 rounded-lg hover:bg-green-200">
                                <i class="fas fa-check mr-1"></i> Approve
                            </button>
                            <button onclick="updateStatus(\${s.id}, 'rejected')" class="bg-red-100 text-red-700 px-4 py-2 rounded-lg hover:bg-red-200">
                                <i class="fas fa-times mr-1"></i> Reject
                            </button>
                        </div>
                    </div>
                \`).join('') + '</div>';

            } catch (err) {
                console.error(err);
                document.getElementById('approvalsList').innerHTML = '<div class="p-6 text-red-500">Failed to load data. Ensure you are an Admin.</div>';
            }
        }

        async function updateStatus(id, status) {
            if(!confirm(\`Mark strategy as \${status}?\`)) return;
            try {
                await axios.put(\`/api/admin/strategies/\${id}/status\`, { status }, {
                    headers: { 'X-Session-ID': sessionId }
                });
                loadPending();
            } catch (err) {
                alert('Action failed');
            }
        }

        loadPending();
    </script>
</body>
</html>
  `);
});

export default adminUI;
