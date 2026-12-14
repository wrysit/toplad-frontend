/**
 * TopLad — Settings Page
 * Theme, trading preferences, notifications, scanner defaults
 */

const SettingsPage = {
  async render(container) {
    container.innerHTML = `
      <div class="settings-layout">
        <nav class="settings-nav">
          <button class="settings-nav-item active" data-section="appearance">Appearance</button>
          <button class="settings-nav-item" data-section="trading">Trading</button>
          <button class="settings-nav-item" data-section="notifications">Notifications</button>
          <button class="settings-nav-item" data-section="scanner">Scanner</button>
          <button class="settings-nav-item" data-section="about">About</button>
        </nav>

        <div class="settings-content">
          <!-- Appearance -->
          <div class="settings-section active" id="sec-appearance">
            <h2>Appearance</h2>
            <div class="card">
              <div class="setting-row">
                <div>
                  <div class="setting-label">Theme</div>
                  <div class="setting-desc">Dark or light interface</div>
                </div>
                <select class="input select" id="set-theme" style="width:140px">
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-label">Accent Colour</div>
                  <div class="setting-desc">Primary highlight colour</div>
                </div>
                <div class="colour-swatches" id="accent-swatches">
                  <div class="swatch active" data-accent="green" style="background:#22c55e" title="Green"></div>
                  <div class="swatch" data-accent="purple" style="background:#a855f7" title="Purple"></div>
                  <div class="swatch" data-accent="cyan" style="background:#06b6d4" title="Cyan"></div>
                  <div class="swatch" data-accent="blue" style="background:#3b82f6" title="Blue"></div>
                </div>
              </div>
            </div>
          </div>

          <!-- Trading -->
          <div class="settings-section" id="sec-trading">
            <h2>Trading Preferences</h2>
            <div class="card">
              <div class="setting-row">
                <div>
                  <div class="setting-label">Default Slippage</div>
                  <div class="setting-desc">Applied to paper &amp; live trades</div>
                </div>
                <input type="number" class="input" id="set-slippage" value="0.5" step="0.1" min="0.1" style="width:100px" />
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-label">Paper Trading Mode</div>
                  <div class="setting-desc">Keep trades simulated until you disable this</div>
                </div>
                <label class="toggle">
                  <input type="checkbox" id="set-paper-mode" checked />
                  <span class="toggle-slider"></span>
                </label>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-label">Live Trading</div>
                  <div class="setting-desc">Requires Phantom approval for every transaction. Currently disabled in frontend.</div>
                </div>
                <span class="badge badge-red">DISABLED</span>
              </div>
            </div>
          </div>

          <!-- Notifications -->
          <div class="settings-section" id="sec-notifications">
            <h2>Notifications</h2>
            <div class="card">
              <div class="setting-row">
                <div>
                  <div class="setting-label">Price Alerts</div>
                  <div class="setting-desc">Notify when watched tokens move significantly</div>
                </div>
                <label class="toggle">
                  <input type="checkbox" id="set-notif-price" checked />
                  <span class="toggle-slider"></span>
                </label>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-label">New Launches</div>
                  <div class="setting-desc">Alert on new pairs matching your filters</div>
                </div>
                <label class="toggle">
                  <input type="checkbox" id="set-notif-launches" checked />
                  <span class="toggle-slider"></span>
                </label>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-label">Whale Buys</div>
                  <div class="setting-desc">Large buy transactions on watched tokens</div>
                </div>
                <label class="toggle">
                  <input type="checkbox" id="set-notif-whale" checked />
                  <span class="toggle-slider"></span>
                </label>
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-label">Smart Money</div>
                  <div class="setting-desc">Activity from tracked smart wallets</div>
                </div>
                <label class="toggle">
                  <input type="checkbox" id="set-notif-smart" />
                  <span class="toggle-slider"></span>
                </label>
              </div>
            </div>
          </div>

          <!-- Scanner -->
          <div class="settings-section" id="sec-scanner">
            <h2>Scanner Defaults</h2>
            <div class="card">
              <p class="text-secondary text-sm mb-12">
                Default values used when opening the Scanner. Advanced filters are on the Filters tab.
              </p>
              <div class="setting-row">
                <div>
                  <div class="setting-label">Default Min Liquidity</div>
                </div>
                <input type="number" class="input" id="set-scan-liq" value="50000" style="width:140px" />
              </div>
              <div class="setting-row">
                <div>
                  <div class="setting-label">Hide High-Risk by Default</div>
                </div>
                <label class="toggle">
                  <input type="checkbox" id="set-scan-hiderugs" checked />
                  <span class="toggle-slider"></span>
                </label>
              </div>
            </div>
          </div>

          <!-- About -->
          <div class="settings-section" id="sec-about">
            <h2>About TopLad Frontend</h2>
            <div class="card">
              <p class="text-secondary" style="line-height:1.7">
                This is the standalone frontend shell for the TopLad platform.<br><br>
                It is deliberately built to integrate with your existing backend services
                (Scanner, Token Research, Paper Trading, Portfolio, Intelligence, Wallet foundations).<br><br>
                No live transactions are performed automatically. Phantom approval is required for any real trades.
              </p>
              <p class="text-muted text-sm mt-16">
                Mock data is currently active. See <code>js/config.js</code> and <code>INTEGRATION.md</code>.
              </p>
            </div>
          </div>

          <div class="mt-16">
            <button class="btn btn-primary" id="btn-save-settings">Save Settings</button>
          </div>
        </div>
      </div>
    `;

    this.bindEvents();
    this.loadCurrent();
  },

  loadCurrent() {
    const settings = AppState.get('settings');
    document.getElementById('set-theme').value = settings.theme || 'dark';
    document.getElementById('set-slippage').value = settings.defaultSlippage || 0.5;

    // Accent
    document.querySelectorAll('#accent-swatches .swatch').forEach(s => {
      s.classList.toggle('active', s.dataset.accent === (settings.accent || 'green'));
    });
  },

  bindEvents() {
    // Section switching
    document.querySelectorAll('.settings-nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.settings-nav-item').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.settings-section').forEach(s => s.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('sec-' + btn.dataset.section).classList.add('active');
      });
    });

    // Accent swatches
    document.querySelectorAll('#accent-swatches .swatch').forEach(s => {
      s.addEventListener('click', () => {
        document.querySelectorAll('#accent-swatches .swatch').forEach(x => x.classList.remove('active'));
        s.classList.add('active');
        document.documentElement.setAttribute('data-accent', s.dataset.accent);
      });
    });

    // Theme select
    document.getElementById('set-theme').addEventListener('change', (e) => {
      document.documentElement.setAttribute('data-theme', e.target.value);
    });

    // Save
    document.getElementById('btn-save-settings').addEventListener('click', async () => {
      const payload = {
        theme: document.getElementById('set-theme').value,
        accent: document.querySelector('#accent-swatches .swatch.active')?.dataset.accent || 'green',
        defaultSlippage: Number(document.getElementById('set-slippage').value),
        paperMode: document.getElementById('set-paper-mode').checked,
        notifications: {
          priceAlerts: document.getElementById('set-notif-price').checked,
          newLaunches: document.getElementById('set-notif-launches').checked,
          whaleBuys: document.getElementById('set-notif-whale').checked,
          smartMoney: document.getElementById('set-notif-smart').checked,
        },
        scanner: {
          minLiquidity: Number(document.getElementById('set-scan-liq').value),
          hideRugs: document.getElementById('set-scan-hiderugs').checked,
        },
      };

      try {
        await TopLadAPI.updateSettings(payload);
        AppState.update('settings', payload);
        Utils.toast('Settings saved', 'success');
      } catch (err) {
        Utils.toast('Failed to save settings', 'error');
      }
    });
  },
};
