/**
 * TopLad — Filters Page
 * Advanced filter system that maps to existing scanner filters
 */

const FiltersPage = {
  async render(container) {
    container.innerHTML = `
      <div class="card" style="max-width:720px">
        <div class="card-header">
          <span class="card-title">Advanced Filter System</span>
        </div>
        <p class="text-secondary mb-12" style="font-size:13px">
          These controls are designed to connect to your existing scanner filter and lifecycle signal system.
          Values are stored locally for now and will be sent to the backend when integrated.
        </p>

        <div class="setting-row">
          <div>
            <div class="setting-label">Minimum Liquidity</div>
            <div class="setting-desc">Ignore pairs below this USD liquidity</div>
          </div>
          <input type="number" class="input" id="adv-min-liq" value="50000" style="width:140px" />
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">Maximum Buy / Sell Tax</div>
            <div class="setting-desc">Filter out high-tax tokens</div>
          </div>
          <input type="number" class="input" id="adv-max-tax" value="10" style="width:140px" />
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">Hide High Rug Score</div>
            <div class="setting-desc">Automatically hide tokens with rug score &gt; 60</div>
          </div>
          <label class="toggle">
            <input type="checkbox" id="adv-hide-rugs" checked />
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">Require Social Links</div>
            <div class="setting-desc">Only show tokens with Twitter / Telegram / Website</div>
          </div>
          <label class="toggle">
            <input type="checkbox" id="adv-require-socials" />
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">Smart Money Activity</div>
            <div class="setting-desc">Prefer tokens with tracked smart wallets</div>
          </div>
          <label class="toggle">
            <input type="checkbox" id="adv-smart-money" />
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">Holder Concentration</div>
            <div class="setting-desc">Max % held by top 10 wallets</div>
          </div>
          <input type="number" class="input" id="adv-holder-conc" value="40" style="width:140px" />
        </div>

        <div class="mt-16 flex gap-12">
          <button class="btn btn-primary" id="btn-save-filters">Save Filters</button>
          <button class="btn btn-secondary" id="btn-reset-filters">Reset to Defaults</button>
        </div>
      </div>
    `;

    this.bindEvents();
  },

  bindEvents() {
    document.getElementById('btn-save-filters').addEventListener('click', async () => {
      const filters = {
        minLiquidity: Number(document.getElementById('adv-min-liq').value),
        maxTax: Number(document.getElementById('adv-max-tax').value),
        hideRugs: document.getElementById('adv-hide-rugs').checked,
        requireSocials: document.getElementById('adv-require-socials').checked,
        smartMoney: document.getElementById('adv-smart-money').checked,
        maxHolderConcentration: Number(document.getElementById('adv-holder-conc').value),
      };

      // In real integration this would call TopLadAPI.updateSettings or a dedicated filters endpoint
      try {
        await TopLadAPI.updateSettings({ scanner: filters });
        Utils.toast('Filters saved (will apply on next scanner load)', 'success');
      } catch (err) {
        Utils.toast('Could not save filters', 'error');
      }
    });

    document.getElementById('btn-reset-filters').addEventListener('click', () => {
      document.getElementById('adv-min-liq').value = 50000;
      document.getElementById('adv-max-tax').value = 10;
      document.getElementById('adv-hide-rugs').checked = true;
      document.getElementById('adv-require-socials').checked = false;
      document.getElementById('adv-smart-money').checked = false;
      document.getElementById('adv-holder-conc').value = 40;
      Utils.toast('Filters reset', 'info');
    });
  },
};
