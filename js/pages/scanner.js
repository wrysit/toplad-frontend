/**
 * TopLad — Scanner Page
 * Connects to existing memecoin scanner functionality
 */

const ScannerPage = {
  async render(container) {
    container.innerHTML = `
      <div class="scanner-layout">
        <aside class="scanner-sidebar">
          <div class="card">
            <div class="card-header">
              <span class="card-title">Quick Filters</span>
            </div>
            <div class="filter-group">
              <label>Min Liquidity (USD)</label>
              <input type="number" class="input" id="f-min-liq" placeholder="50000" value="50000" />
            </div>
            <div class="filter-group mt-12">
              <label>Min Volume 24h</label>
              <input type="number" class="input" id="f-min-vol" placeholder="100000" />
            </div>
            <div class="filter-group mt-12">
              <label>Max Age</label>
              <select class="input select" id="f-max-age">
                <option value="">Any</option>
                <option value="1h">1 hour</option>
                <option value="6h">6 hours</option>
                <option value="24h">24 hours</option>
                <option value="7d">7 days</option>
              </select>
            </div>
            <div class="filter-group mt-12">
              <label>Rug Score</label>
              <select class="input select" id="f-rug">
                <option value="">Any</option>
                <option value="low">Low risk only</option>
                <option value="medium">Medium or better</option>
              </select>
            </div>
            <button class="btn btn-primary btn-block mt-16" id="btn-apply-filters">
              Apply Filters
            </button>
            <p class="text-sm text-muted mt-12">
              These filters map to your existing scanner filter system.
            </p>
          </div>
        </aside>

        <div class="card">
          <div class="card-header">
            <span class="card-title">Token Scanner</span>
            <div class="flex gap-8">
              <input type="search" class="input" id="scanner-search" placeholder="Search symbol or address…" style="width:200px;padding:8px 12px" />
              <button class="btn btn-sm btn-secondary" id="btn-refresh-scanner">Refresh</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="scanner-table">
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Age</th>
                  <th>Liquidity</th>
                  <th>Volume 24h</th>
                  <th>Buys / Sells</th>
                  <th>Holders</th>
                  <th>Rug Score</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="scanner-body">
                <tr><td colspan="8" class="loading-overlay">Loading scanner…</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    await this.loadTokens();
    this.bindEvents();
  },

  async loadTokens(filters = {}) {
    const tbody = document.getElementById('scanner-body');
    try {
      const tokens = await TopLadAPI.getScannerTokens(filters);
      if (!tokens.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state">No tokens match the current filters.</td></tr>`;
        return;
      }

      tbody.innerHTML = tokens.map(t => `
        <tr>
          <td>
            <div class="token-cell">
              <div class="avatar-fallback">${t.symbol.charAt(0)}</div>
              <div>
                <div style="font-weight:600">${Utils.escapeHtml(t.symbol)}</div>
                <div class="text-sm text-muted">${Utils.escapeHtml(t.name)}</div>
              </div>
            </div>
          </td>
          <td class="text-secondary">${Utils.escapeHtml(t.age)}</td>
          <td class="font-mono">${Utils.formatUsd(t.liquidity, true)}</td>
          <td class="font-mono">${Utils.formatUsd(t.volume24h, true)}</td>
          <td>
            <span class="positive">${t.buys}</span>
            <span class="text-muted"> / </span>
            <span class="negative">${t.sells}</span>
          </td>
          <td>${Utils.formatNumber(t.holders)}</td>
          <td>
            <span class="rug-score ${t.rugLevel}">${t.rugScore}</span>
          </td>
          <td>
            <button class="btn btn-sm btn-secondary btn-view-token" data-address="${Utils.escapeHtml(t.address)}">
              View
            </button>
          </td>
        </tr>
      `).join('');

      // View buttons → navigate to overview (in real app you would pass the address)
      tbody.querySelectorAll('.btn-view-token').forEach(btn => {
        btn.addEventListener('click', () => {
          App.navigate('overview');
          Utils.toast('Loading token ' + btn.dataset.address, 'info');
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-state">Failed to load scanner data.</td></tr>`;
      Utils.toast('Scanner error: ' + err.message, 'error');
    }
  },

  bindEvents() {
    document.getElementById('btn-apply-filters').addEventListener('click', () => {
      const filters = {
        minLiquidity: document.getElementById('f-min-liq').value,
        minVolume: document.getElementById('f-min-vol').value,
        maxAge: document.getElementById('f-max-age').value,
        rug: document.getElementById('f-rug').value,
      };
      this.loadTokens(filters);
      Utils.toast('Filters applied (demo)', 'info');
    });

    document.getElementById('btn-refresh-scanner').addEventListener('click', () => {
      this.loadTokens();
    });

    const search = document.getElementById('scanner-search');
    search.addEventListener('input', Utils.debounce(() => {
      // Client-side filter for demo; real implementation sends to backend
      const q = search.value.toLowerCase();
      document.querySelectorAll('#scanner-body tr').forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(q) ? '' : 'none';
      });
    }, 200));
  },
};
