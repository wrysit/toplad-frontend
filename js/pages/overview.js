/**
 * TopLad — Overview Page
 * Displays token research + quick buy (paper by default)
 */

const OverviewPage = {
  async render(container) {
    container.innerHTML = `
      <div class="paper-banner">
        <strong>PAPER MODE</strong>
        <span>— Trades here are simulated. Live trading requires explicit Phantom approval.</span>
      </div>

      <div class="overview-layout">
        <div class="overview-main">
          <!-- Token Header -->
          <div class="card">
            <div class="token-header" id="token-header">
              <div class="token-avatar" id="token-avatar">🐕</div>
              <div class="token-info">
                <h1 id="token-name">— <span class="badge badge-purple">MEMECOIN</span></h1>
                <div class="token-meta">
                  <span class="font-mono text-secondary" id="token-pair">—</span>
                  <span class="text-muted" id="token-address">—</span>
                  <span class="badge badge-green" id="token-live" style="display:none">● Live</span>
                </div>
                <div class="token-tags" id="token-tags"></div>
              </div>
            </div>

            <div class="price-display">
              <span class="price-value" id="token-price">—</span>
              <span class="price-change" id="token-change">—</span>
            </div>

            <div class="chart-timeframes" id="chart-tfs">
              <button class="tf-btn" data-tf="1M">1M</button>
              <button class="tf-btn" data-tf="5M">5M</button>
              <button class="tf-btn active" data-tf="15M">15M</button>
              <button class="tf-btn" data-tf="1H">1H</button>
              <button class="tf-btn" data-tf="4H">4H</button>
              <button class="tf-btn" data-tf="24H">24H</button>
            </div>

            <div class="chart-container" id="chart-container">
              <div class="chart-placeholder">
                Chart area — connect your existing charting library or TradingView widget here.<br>
                <span class="text-sm">Mock price data is available via TopLadAPI.getTokenChart()</span>
              </div>
            </div>
          </div>

          <!-- Key Metrics -->
          <div class="metrics-grid" id="metrics-grid">
            <div class="metric-card">
              <div class="metric-label">Market Cap</div>
              <div class="metric-value" id="m-mcap">—</div>
              <div class="metric-change positive" id="m-mcap-chg"></div>
            </div>
            <div class="metric-card">
              <div class="metric-label">24H Volume</div>
              <div class="metric-value" id="m-vol">—</div>
              <div class="metric-change positive" id="m-vol-chg"></div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Holders</div>
              <div class="metric-value" id="m-holders">—</div>
              <div class="metric-change" id="m-holders-chg"></div>
            </div>
            <div class="metric-card">
              <div class="metric-label">Liquidity</div>
              <div class="metric-value" id="m-liq">—</div>
              <div class="metric-change" id="m-liq-status"></div>
            </div>
          </div>

          <!-- Recent Transactions -->
          <div class="card">
            <div class="card-header">
              <span class="card-title">Recent Transactions</span>
              <button class="btn btn-sm btn-secondary">View All</button>
            </div>
            <div class="tx-list" id="tx-list">
              <div class="loading-overlay">Loading transactions…</div>
            </div>
          </div>
        </div>

        <!-- Quick Buy Panel -->
        <div class="quick-buy">
          <div class="card">
            <div class="card-header">
              <span class="card-title">Quick Buy</span>
              <span class="badge badge-purple">PAPER</span>
            </div>

            <div class="qb-row">
              <span>You Pay</span>
              <span class="qb-balance" id="qb-balance">SOL Balance: —</span>
            </div>

            <div class="qb-input-wrap">
              <input type="number" class="input" id="qb-amount" value="1.00" min="0" step="0.01" />
              <button class="qb-max" id="qb-max">MAX</button>
            </div>

            <div>
              <input type="range" class="qb-slider" id="qb-slider" min="0" max="100" value="25" />
              <div class="qb-percent-labels">
                <span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span>
              </div>
            </div>

            <div class="qb-receive">
              You Receive (FDOG) ≈ <strong id="qb-receive">—</strong>
            </div>

            <button class="btn btn-primary btn-block" id="qb-buy-btn">
              ⇄ BUY (Paper)
            </button>

            <div class="qb-slippage">
              <span>Slippage Tolerance</span>
              <span id="qb-slippage-val">0.5%</span>
            </div>

            <p class="text-sm text-muted" style="margin-top:8px">
              Transactions are final in paper mode. Live trading requires Phantom approval.
            </p>
          </div>
        </div>
      </div>
    `;

    await this.loadData();
    this.bindEvents();
  },

  async loadData() {
    try {
      // In a real flow you would pass a token address from the scanner
      const token = await TopLadAPI.getTokenInfo('8xKz...pQ9v');
      AppState.set('currentToken', token);

      // Header
      document.getElementById('token-name').innerHTML =
        `${Utils.escapeHtml(token.name)} <span class="badge badge-purple">MEMECOIN</span>`;
      document.getElementById('token-pair').textContent = token.pair;
      document.getElementById('token-address').textContent = token.address;
      document.getElementById('token-price').textContent = '$' + Utils.formatPrice(token.price);

      const changeEl = document.getElementById('token-change');
      changeEl.textContent = Utils.formatPct(token.priceChange24h) + ' (24H)';
      changeEl.className = 'price-change ' + (token.priceChange24h >= 0 ? 'positive' : 'negative');

      if (token.isLive) {
        const live = document.getElementById('token-live');
        live.style.display = 'inline-flex';
        live.textContent = `● Live on ${token.dex}`;
      }

      // Tags
      const tagsEl = document.getElementById('token-tags');
      tagsEl.innerHTML = (token.tags || []).map(t =>
        `<span class="tag ${t.toLowerCase()}">${Utils.escapeHtml(t)}</span>`
      ).join('');

      // Metrics
      document.getElementById('m-mcap').textContent = Utils.formatUsd(token.marketCap, true);
      document.getElementById('m-vol').textContent = Utils.formatUsd(token.volume24h, true);
      document.getElementById('m-holders').textContent = Utils.formatNumber(token.holders);
      document.getElementById('m-liq').textContent = Utils.formatUsd(token.liquidity, true);
      document.getElementById('m-liq-status').innerHTML = token.liquidityLocked
        ? '<span class="positive">🔒 Locked</span>' : '';

      // Transactions
      const txs = await TopLadAPI.getRecentTransactions(token.address);
      const list = document.getElementById('tx-list');
      list.innerHTML = txs.map(tx => `
        <div class="tx-item">
          <span class="tx-type ${tx.type.toLowerCase()}">${tx.type}</span>
          <span class="font-mono text-secondary">${Utils.escapeHtml(tx.wallet)}</span>
          <span class="${tx.type === 'BUY' ? 'positive' : 'negative'}">
            ${tx.type === 'BUY' ? '+' : '-'}${Utils.formatNumber(tx.amount)}
          </span>
          <span class="text-secondary">${Utils.formatUsd(tx.valueUsd)}</span>
        </div>
      `).join('');

      // Quick buy balance
      const wallet = AppState.get('wallet');
      document.getElementById('qb-balance').textContent =
        wallet.connected ? `SOL Balance: ${wallet.balanceSol.toFixed(4)}` : 'SOL Balance: —';

      this.updateReceiveEstimate();
    } catch (err) {
      console.error(err);
      Utils.toast('Failed to load token data', 'error');
    }
  },

  bindEvents() {
    // Timeframe buttons (visual only for now)
    document.querySelectorAll('#chart-tfs .tf-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#chart-tfs .tf-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        // Real implementation: TopLadAPI.getTokenChart(address, btn.dataset.tf)
      });
    });

    const amountInput = document.getElementById('qb-amount');
    const slider = document.getElementById('qb-slider');

    amountInput.addEventListener('input', () => this.updateReceiveEstimate());
    slider.addEventListener('input', () => {
      const wallet = AppState.get('wallet');
      if (wallet.connected) {
        const pct = Number(slider.value) / 100;
        amountInput.value = (wallet.balanceSol * pct).toFixed(4);
        this.updateReceiveEstimate();
      }
    });

    document.getElementById('qb-max').addEventListener('click', () => {
      const wallet = AppState.get('wallet');
      if (wallet.connected) {
        amountInput.value = wallet.balanceSol.toFixed(4);
        slider.value = 100;
        this.updateReceiveEstimate();
      } else {
        Utils.toast('Connect wallet first (demo)', 'info');
      }
    });

    document.getElementById('qb-buy-btn').addEventListener('click', async () => {
      const amount = Number(amountInput.value);
      if (!amount || amount <= 0) {
        Utils.toast('Enter a valid amount', 'error');
        return;
      }

      const token = AppState.get('currentToken');
      try {
        const result = await TopLadAPI.paperBuy({
          tokenAddress: token.fullAddress || token.address,
          amountSol: amount,
          slippage: TopLadConfig.DEFAULT_SLIPPAGE,
        });
        Utils.toast(result.message || 'Paper buy submitted', 'success');
      } catch (err) {
        Utils.toast('Buy failed: ' + err.message, 'error');
      }
    });
  },

  updateReceiveEstimate() {
    const token = AppState.get('currentToken');
    if (!token) return;
    const sol = Number(document.getElementById('qb-amount').value) || 0;
    // Very rough estimate using mock price (real calc comes from backend)
    const solPrice = 172.45; // mock SOL price
    const receive = (sol * solPrice) / token.price;
    document.getElementById('qb-receive').textContent =
      Utils.formatNumber(Math.floor(receive)) + ' ' + token.symbol;
  },
};
