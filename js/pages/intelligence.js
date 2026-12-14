/**
 * TopLad — Intelligence Page
 * Foundations for smart-money, narratives, and on-chain intel
 */

const IntelligencePage = {
  async render(container) {
    container.innerHTML = `
      <div class="intel-grid">
        <div class="card intel-card" style="grid-column: 1 / -1">
          <div class="card-header">
            <span class="card-title">Alpha Signals</span>
            <span class="badge badge-purple">LIVE FEED</span>
          </div>
          <div id="intel-signals">
            <div class="loading-overlay">Loading signals…</div>
          </div>
        </div>

        <div class="card intel-card">
          <div class="card-header">
            <span class="card-title">Trending Narratives</span>
          </div>
          <div id="intel-narratives"></div>
        </div>

        <div class="card intel-card">
          <div class="card-header">
            <span class="card-title">Modules</span>
          </div>
          <p class="text-secondary text-sm">
            This area is reserved for your existing and future intelligence modules:
          </p>
          <ul class="text-secondary text-sm mt-12" style="padding-left:18px;line-height:1.8">
            <li>Wallet &amp; token research</li>
            <li>On-chain intelligence</li>
            <li>Smart-money tracking</li>
            <li>Narrative detection</li>
            <li>Social sentiment</li>
          </ul>
          <p class="text-muted text-sm mt-12">
            Connect your backend endpoints in <code>js/api.js</code> and
            <code>js/config.js</code> to populate these panels with real data.
          </p>
        </div>
      </div>
    `;

    await this.load();
  },

  async load() {
    try {
      const data = await TopLadAPI.getIntelligenceSignals();

      const signalsEl = document.getElementById('intel-signals');
      signalsEl.innerHTML = data.signals.map(s => `
        <div class="signal-item">
          <div class="signal-icon">◈</div>
          <div>
            <div style="font-weight:600;font-size:14px">${Utils.escapeHtml(s.title)}</div>
            <div class="text-secondary text-sm">${Utils.escapeHtml(s.desc)}</div>
            <div class="text-muted text-sm mt-8">${Utils.escapeHtml(s.time)}</div>
          </div>
        </div>
      `).join('');

      const narrEl = document.getElementById('intel-narratives');
      narrEl.innerHTML = data.narratives.map(n => `
        <div class="setting-row" style="padding:10px 0">
          <div>
            <div class="setting-label">${Utils.escapeHtml(n.name)}</div>
            <div class="setting-desc">${n.tokens} tokens</div>
          </div>
          <div style="font-weight:600;color:var(--accent-purple)">${n.heat}</div>
        </div>
      `).join('');
    } catch (err) {
      Utils.toast('Failed to load intelligence data', 'error');
    }
  },
};
