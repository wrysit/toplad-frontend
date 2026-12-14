/**
 * TopLad — Buys & Sells Page
 * Shows paper trading activity + live feed foundations
 */

const BuysSellsPage = {
  async render(container) {
    container.innerHTML = `
      <div class="paper-banner">
        <strong>PAPER MODE</strong>
        <span>— Showing simulated positions. Live activity will appear here once connected.</span>
      </div>

      <div class="portfolio-summary">
        <div class="card">
          <div class="metric-label">Open Paper Positions</div>
          <div class="metric-value" id="bs-open-count">—</div>
        </div>
        <div class="card">
          <div class="metric-label">Closed Trades</div>
          <div class="metric-value" id="bs-closed-count">—</div>
        </div>
        <div class="card">
          <div class="metric-label">Realised P&L (Paper)</div>
          <div class="metric-value" id="bs-realised">—</div>
        </div>
      </div>

      <div class="card mt-16">
        <div class="card-header">
          <span class="card-title">Open Positions</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Token</th>
                <th>Side</th>
                <th>Entry</th>
                <th>Current</th>
                <th>Size</th>
                <th>P&L</th>
                <th></th>
              </tr>
            </thead>
            <tbody id="bs-open-body">
              <tr><td colspan="7" class="loading-overlay">Loading…</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card mt-16">
        <div class="card-header">
          <span class="card-title">Closed Positions</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Token</th>
                <th>Side</th>
                <th>Entry → Exit</th>
                <th>Size</th>
                <th>P&L</th>
                <th>Closed</th>
              </tr>
            </thead>
            <tbody id="bs-closed-body">
              <tr><td colspan="6" class="loading-overlay">Loading…</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    await this.loadPositions();
  },

  async loadPositions() {
    try {
      const data = await TopLadAPI.getPaperPositions();

      document.getElementById('bs-open-count').textContent = data.open.length;
      document.getElementById('bs-closed-count').textContent = data.closed.length;

      const realised = data.closed.reduce((sum, p) => sum + p.pnlUsd, 0);
      const el = document.getElementById('bs-realised');
      el.textContent = Utils.formatUsd(realised);
      el.className = 'metric-value ' + (realised >= 0 ? 'positive' : 'negative');

      // Open
      const openBody = document.getElementById('bs-open-body');
      if (!data.open.length) {
        openBody.innerHTML = `<tr><td colspan="7" class="empty-state">No open paper positions</td></tr>`;
      } else {
        openBody.innerHTML = data.open.map(p => `
          <tr>
            <td style="font-weight:600">${Utils.escapeHtml(p.symbol)}</td>
            <td><span class="badge ${p.side === 'LONG' ? 'badge-green' : 'badge-red'}">${p.side}</span></td>
            <td class="font-mono">${Utils.formatPrice(p.entry)}</td>
            <td class="font-mono">${Utils.formatPrice(p.current)}</td>
            <td class="font-mono">${Utils.formatNumber(p.size)}</td>
            <td class="pnl ${p.pnlUsd >= 0 ? 'positive' : 'negative'}">
              ${Utils.formatUsd(p.pnlUsd)} (${Utils.formatPct(p.pnlPct)})
            </td>
            <td>
              <button class="btn btn-sm btn-danger btn-paper-sell" data-id="${p.id}">
                Sell
              </button>
            </td>
          </tr>
        `).join('');

        openBody.querySelectorAll('.btn-paper-sell').forEach(btn => {
          btn.addEventListener('click', async () => {
            try {
              const result = await TopLadAPI.paperSell({ positionId: btn.dataset.id });
              Utils.toast(result.message || 'Paper sell submitted', 'success');
              this.loadPositions();
            } catch (err) {
              Utils.toast('Sell failed: ' + err.message, 'error');
            }
          });
        });
      }

      // Closed
      const closedBody = document.getElementById('bs-closed-body');
      if (!data.closed.length) {
        closedBody.innerHTML = `<tr><td colspan="6" class="empty-state">No closed positions yet</td></tr>`;
      } else {
        closedBody.innerHTML = data.closed.map(p => `
          <tr>
            <td style="font-weight:600">${Utils.escapeHtml(p.symbol)}</td>
            <td><span class="badge ${p.side === 'LONG' ? 'badge-green' : 'badge-red'}">${p.side}</span></td>
            <td class="font-mono">${Utils.formatPrice(p.entry)} → ${Utils.formatPrice(p.exit)}</td>
            <td class="font-mono">${Utils.formatNumber(p.size)}</td>
            <td class="pnl ${p.pnlUsd >= 0 ? 'positive' : 'negative'}">
              ${Utils.formatUsd(p.pnlUsd)} (${Utils.formatPct(p.pnlPct)})
            </td>
            <td class="text-secondary text-sm">${new Date(p.closedAt).toLocaleString()}</td>
          </tr>
        `).join('');
      }
    } catch (err) {
      Utils.toast('Failed to load positions', 'error');
    }
  },
};
