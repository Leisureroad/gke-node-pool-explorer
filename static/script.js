document.addEventListener('DOMContentLoaded', () => {
    const searchBtn = document.getElementById('search-btn');
    const labelKeyInput = document.getElementById('label-key');
    const labelValueInput = document.getElementById('label-value');
    const nodeNameInput = document.getElementById('node-name');
    const resultsArea = document.getElementById('results-area');
    const tableBody = document.getElementById('nodes-table-body');
    const nodeCount = document.getElementById('node-count');
    const statusMessage = document.getElementById('status-message');
    const tabBtns = document.querySelectorAll('.tab-btn');
    const searchSections = document.querySelectorAll('.search-section');

    let currentMode = 'label-search';

    // Initial Fetch
    fetchLabels();

    // Tab Switching
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentMode = btn.dataset.tab;

            // Toggle sections
            searchSections.forEach(section => {
                if (section.id === `${currentMode}-section`) {
                    section.classList.remove('hidden');
                } else {
                    section.classList.add('hidden');
                }
            });

            // Clear status when switching
            showStatus('');
        });
    });

    searchBtn.addEventListener('click', fetchNodes);

    // Allow Enter key to trigger search
    labelKeyInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') fetchNodes();
    });
    labelValueInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') fetchNodes();
    });
    nodeNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') fetchNodes();
    });

    async function fetchNodes() {
        showStatus(''); // Clear status

        let url = '/api/nodes?';

        if (currentMode === 'label-search') {
            const key = labelKeyInput.value.trim();
            const value = labelValueInput.value.trim();

            if (!key) {
                showStatus('Please enter a Label Key', 'error');
                return;
            }
            url += `label_key=${encodeURIComponent(key)}`;
            if (value) {
                url += `&label_value=${encodeURIComponent(value)}`;
            }
        } else {
            const name = nodeNameInput.value.trim();
            if (!name) {
                showStatus('Please enter a Node Name', 'error');
                return;
            }
            url += `name_filter=${encodeURIComponent(name)}`;
        }

        // Loading state
        searchBtn.disabled = true;
        searchBtn.innerHTML = `<span>Searching...</span>`;
        resultsArea.classList.add('hidden');

        try {
            const response = await fetch(url);

            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.detail || 'Failed to fetch nodes');
            }

            const data = await response.json();
            renderTable(data.nodes);
        } catch (error) {
            showStatus(`Error: ${error.message}`, 'error');
        } finally {
            searchBtn.disabled = false;
            searchBtn.innerHTML = `<span>Search Nodes</span>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>`;
        }
    }

    function renderTable(nodes) {
        tableBody.innerHTML = '';

        if (!nodes || nodes.length === 0) {
            showStatus('No nodes found matching the criteria.', 'info');
            return;
        }

        nodeCount.textContent = nodes.length;
        resultsArea.classList.remove('hidden');

        nodes.forEach(node => {
            const tr = document.createElement('tr');

            // Format labels (show top 3 or specific ones, otherwise it gets too cluttered)
            // Prioritize the user's query label + easy to read ones like 'instance-type'
            const sortedLabels = Object.entries(node.labels)
                .sort((a, b) => a[0].length - b[0].length) // shortest first often better
                .slice(0, 5); // Show first 5

            let labelsHtml = '';

            // Check if we have a queried label to show prominently
            const queriedKey = (currentMode === 'label-search') ? labelKeyInput.value.trim() : null;
            if (queriedKey && node.labels[queriedKey]) {
                const val = node.labels[queriedKey];
                // Show queried label with a distinct style or just first
                labelsHtml += `<div style="margin-bottom: 0.5rem;"><span class="label-tag" style="background: rgba(16, 185, 129, 0.1); color: #10B981; border: 1px solid rgba(16, 185, 129, 0.2);">Queried: ${queriedKey.split('/').pop()}: ${val}</span></div>`;
            }

            // If there's a specific pool label, highlight it
            const poolLabel = node.labels['cloud.google.com/gke-nodepool'];
            if (poolLabel) {
                labelsHtml += `<span class="pool-name">Pool: ${poolLabel}</span>`;
            }

            labelsHtml += `<div class="labels-container">`;
            sortedLabels.forEach(([k, v]) => {
                // Skip the pool label here if we showed it above, AND skip queried label if showed above
                if (k !== 'cloud.google.com/gke-nodepool' && k !== queriedKey) {
                    labelsHtml += `<span class="label-tag" title="${k}: ${v}">${k.split('/').pop()}: ${v}</span>`;
                }
            });
            labelsHtml += `</div>`;

            // Status Class
            const statusClass = node.status === 'Ready' ? 'status-ready' : 'status-notready';

            tr.innerHTML = `
                <td><strong>${node.name}</strong></td>
                <td><span class="${statusClass}">${node.status}</span></td>
                <td>${labelsHtml}</td>
                <td>
                    Small: ${node.capacity.cpu} CPU<br>
                    ${node.capacity.memory} Mem
                </td>
            `;
            tableBody.appendChild(tr);
        });
    }

    function showStatus(msg, type = 'info') {
        if (!msg) {
            statusMessage.classList.add('hidden');
            return;
        }
        statusMessage.textContent = msg;
        statusMessage.className = ''; // reset
        statusMessage.classList.add(type === 'error' ? 'status-error' : 'status-info');
        // Add minimal styling for these inline
        statusMessage.style.color = type === 'error' ? '#EF4444' : '#94A3B8';
        statusMessage.style.padding = '1rem';
        statusMessage.style.textAlign = 'center';
        statusMessage.classList.remove('hidden');
    }

    async function fetchLabels() {
        try {
            const response = await fetch('/api/labels');
            if (!response.ok) throw new Error('Failed to fetch labels');
            const data = await response.json();

            // Populate select
            if (data.labels && data.labels.length > 0) {
                // Keep the default option
                labelKeyInput.innerHTML = '<option value="" disabled selected>Select a label key...</option>';

                data.labels.forEach(label => {
                    const option = document.createElement('option');
                    option.value = label;
                    option.textContent = label;
                    labelKeyInput.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Error fetching labels:', error);
            showStatus('Failed to load label keys', 'error');
        }
    }
});
