/**
 * TopLad Frontend — Application entry point
 */

const App = {
  pages: {
    overview: OverviewPage,
    scanner: ScannerPage,
    filters: FiltersPage,
    'buys-sells': BuysSellsPage,
    portfolio: PortfolioPage,
    intelligence: IntelligencePage,
    settings: SettingsPage,
  },

  async init() {
    // Apply saved theme / accent
    const settings = AppState.get('settings');
    document.documentElement.setAttribute('data-theme', settings.theme || 'dark');
    document.documentElement.setAttribute('data-accent', settings.accent || 'green');

    Navbar.init();
    Navbar.updateWalletUI();

    // Default route
    const hash = window.location.hash.replace('#', '') || 'overview';
    this.navigate(hash, false);

    // Hash routing (simple, works well for SPA without a server)
    window.addEventListener('hashchange', () => {
      const page = window.location.hash.replace('#', '') || 'overview';
      this.navigate(page, false);
    });

    console.info(
      '%cTopLad Frontend ready',
      'color:#22c55e;font-weight:bold',
      `\nMock data: ${TopLadConfig.USE_MOCK_DATA ? 'ON' : 'OFF'}`,
      `\nAPI base: ${TopLadConfig.API_BASE_URL}`
    );
  },

  async navigate(page, updateHash = true) {
    if (!this.pages[page]) page = 'overview';

    AppState.set('currentPage', page);
    Navbar.setActive(page);

    if (updateHash) {
      window.location.hash = page;
    }

    const container = document.getElementById('main-content');
    container.innerHTML = '<div class="loading-overlay">Loading…</div>';

    try {
      await this.pages[page].render(container);
    } catch (err) {
      console.error('Page render error:', err);
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">⚠️</div>
          <div>Failed to load page.</div>
          <div class="text-sm mt-8">${Utils.escapeHtml(err.message)}</div>
        </div>
      `;
    }

    // Scroll to top on navigation (nice on mobile)
    window.scrollTo(0, 0);
  },
};

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
