/**
 * TopLad — Navigation handling
 */

const Navbar = {
  init() {
    // Desktop tabs
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const page = btn.dataset.page;
        if (page) App.navigate(page);
      });
    });

    // Mobile tabs
    document.querySelectorAll('.mobile-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        const page = btn.dataset.page;
        if (page) App.navigate(page);
      });
    });

    // Theme toggle
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        themeBtn.textContent = next === 'dark' ? '☾' : '☀';
        AppState.update('settings', { theme: next });
      });
    }

    // Wallet button (placeholder — real Phantom connection later)
    const walletBtn = document.getElementById('btn-connect-wallet');
    const walletStatus = document.getElementById('wallet-status');

    const handleWalletClick = () => {
      if (AppState.get('wallet').connected) {
        // Disconnect (mock)
        AppState.set('wallet', { connected: false, address: null, balanceSol: 0 });
        this.updateWalletUI();
        Utils.toast('Wallet disconnected (demo)', 'info');
      } else {
        // Simulate connection — real Phantom integration goes here
        AppState.set('wallet', {
          connected: true,
          address: '0x7A...3f2B',
          balanceSol: 12.4581,
        });
        this.updateWalletUI();
        Utils.toast('Wallet connected (demo mode)', 'success');
      }
    };

    if (walletBtn) walletBtn.addEventListener('click', handleWalletClick);
    if (walletStatus) walletStatus.addEventListener('click', handleWalletClick);
  },

  setActive(page) {
    document.querySelectorAll('.nav-tab, .mobile-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.page === page);
    });
  },

  updateWalletUI() {
    const wallet = AppState.get('wallet');
    const dot = document.querySelector('.wallet-dot');
    const addr = document.getElementById('wallet-address');

    if (wallet.connected) {
      if (dot) {
        dot.classList.remove('offline');
        dot.classList.add('online');
      }
      if (addr) addr.textContent = wallet.address;
    } else {
      if (dot) {
        dot.classList.remove('online');
        dot.classList.add('offline');
      }
      if (addr) addr.textContent = 'Connect Wallet';
    }
  },
};
