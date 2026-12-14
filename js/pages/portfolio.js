/**
 * TopLad — Portfolio Page
 */

const PortfolioPage = {
  async render(container) {
    container.innerHTML = `
      <div class="portfolio-summary" id="pf-summary">
        <div class="card">
          <div class="metric-label">Total Portfolio Value</div>
          <div class="portfolio-value" id="pf-total">—</div>
          <div class="metric-change" id="pf-change">—</div>
        </div>
        <div class="card">
          <div class="metric-label">Unrealised P&L</div>
          <div class="metric-value" id="pf-unrealised">—</div>
        </div>
        <div class="card">
          <div class="metric-label">Realised P&L</div>
          <div class="metric-value" id="pf-realised">—</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <span class="card-title">Holdings</span>
        </div>
        <div class="table-wrap">
          <table class="holdings-table">
            <thead>
              <tr>
                <th>Token</th>
                <th>Amount</th>
                <th>Avg Buy</th>
                <th>Current</th>
                <th>Value</th>
                <th>P&L</th>
              </tr>
            </thead>
            <tbody id="pf-holdings">
              <tr><td colspan="6" class="loading-overlay">Loading portfolio…</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    await this.load();
  },

  async load() {
    try {
      const data = await TopLadAPI.getPortfolio();

      document.getElementById('pf-total').textContent = Utils.formatUsd(data.totalValueUsd);
      const chg = document.getElementById('pf-change');
      chg.textContent = Utils.formatPct(data.change24h) + ' (24h)';
      chg.className = 'metric-change ' + (data.change24h >= 0 ? 'positive' : 'negative');

      const un = document.getElementById('pf-unrealised');
      un.textContent = Utils.formatUsd(data.unrealisedPnl);
      un.className = 'metric-value ' + (data.unrealisedPnl >= 0 ? 'positive' : 'negative');

      const re = document.getElementById('pf-realised');
      re.textContent = Utils.formatUsd(data.realisedPnl);
      re.className = 'metric-value ' + (data.realisedPnl >= 0 ? 'positive' : 'negative');

      const body = document.getElementById('pf-holdings');
      if (!data.holdings.length) {
        body.innerHTML = `<tr><td colspan="6" class="empty-state">No holdings yet</td></tr>`;
        return;
      }

      body.innerHTML = data.holdings.map(h => `
        <tr>
          <td>
            <div style="font-weight:600">${Utils.escapeHtml(h.symbol)}</div>
            <div class="text-sm text-muted">${Utils.escapeHtml(h.name)}</div>
          </td>
          <td class="font-mono">${Utils.formatNumber(h.amount)}</td>
          <td class="font-mono">${Utils.formatPrice(h.avgBuy)}</td>
          <td class="font-mono">${Utils.formatPrice(h.currentPrice)}</td>
          <td class="font-mono">${Utils.formatUsd(h.valueUsd)}</td>
          <td class="pnl ${h.pnlUsd >= 0 ? 'positive' : 'negative'}">
            ${Utils.formatUsd(h.pnlUsd)}<br>
            <span class="text-sm">${Utils.formatPct(h.pnlPct)}</span>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      Utils.toast('Failed to load portfolio', 'error');
    }
  },
};
