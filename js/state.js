/**
 * TopLad Frontend — Simple reactive state
 * ---------------------------------------
 * Lightweight pub/sub store. No frameworks required.
 */

const AppState = (() => {
  const state = {
    currentPage: 'overview',
    currentToken: null,
    wallet: {
      connected: false,
      address: null,
      balanceSol: 0,
    },
    settings: {
      theme: 'dark',
      accent: 'green',
      defaultSlippage: 0.5,
    },
    paperMode: true,          // true = paper trading, false = live (when enabled)
    isLoading: false,
  };

  const listeners = new Map();

  function get(key) {
    return key ? state[key] : { ...state };
  }

  function set(key, value) {
    const old = state[key];
    state[key] = value;
    notify(key, value, old);
  }

  function update(key, partial) {
    if (typeof state[key] === 'object' && state[key] !== null) {
      state[key] = { ...state[key], ...partial };
      notify(key, state[key]);
    }
  }

  function subscribe(key, callback) {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(callback);
    return () => listeners.get(key).delete(callback);
  }

  function notify(key, value, oldValue) {
    if (listeners.has(key)) {
      listeners.get(key).forEach(cb => cb(value, oldValue));
    }
    // Global wildcard listeners
    if (listeners.has('*')) {
      listeners.get('*').forEach(cb => cb(key, value, oldValue));
    }
  }

  return { get, set, update, subscribe };
})();
