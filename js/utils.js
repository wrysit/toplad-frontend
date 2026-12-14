/**
 * TopLad Frontend — Utility helpers
 */

const Utils = {
  /**
   * Format a number as USD currency
   */
  formatUsd(value, compact = false) {
    if (value == null || isNaN(value)) return '—';
    if (compact) {
      if (Math.abs(value) >= 1_000_000) return '$' + (value / 1_000_000).toFixed(2) + 'M';
      if (Math.abs(value) >= 1_000) return '$' + (value / 1_000).toFixed(2) + 'K';
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: value < 1 ? 6 : 2,
    }).format(value);
  },

  /**
   * Format a price with appropriate decimals
   */
  formatPrice(value) {
    if (value == null || isNaN(value)) return '—';
    if (value < 0.0001) return value.toFixed(8);
    if (value < 0.01) return value.toFixed(6);
    if (value < 1) return value.toFixed(4);
    return value.toFixed(2);
  },

  /**
   * Format percentage change
   */
  formatPct(value, showSign = true) {
    if (value == null || isNaN(value)) return '—';
    const sign = showSign && value > 0 ? '+' : '';
    return sign + value.toFixed(2) + '%';
  },

  /**
   * Shorten a Solana address
   */
  shortAddress(addr, chars = 4) {
    if (!addr) return '—';
    if (addr.length <= chars * 2 + 3) return addr;
    return addr.slice(0, chars) + '...' + addr.slice(-chars);
  },

  /**
   * Format large numbers with K/M/B
   */
  formatNumber(value) {
    if (value == null || isNaN(value)) return '—';
    if (value >= 1_000_000_000) return (value / 1_000_000_000).toFixed(2) + 'B';
    if (value >= 1_000_000) return (value / 1_000_000).toFixed(2) + 'M';
    if (value >= 1_000) return (value / 1_000).toFixed(1) + 'K';
    return value.toLocaleString();
  },

  /**
   * Simple toast notification
   */
  toast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);

    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(40px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 250);
    }, duration);
  },

  /**
   * Debounce helper
   */
  debounce(fn, ms = 300) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
  },

  /**
   * Escape HTML to prevent XSS when injecting strings
   */
  escapeHtml(str) {
    if (typeof str !== 'string') return str;
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return str.replace(/[&<>"']/g, c => map[c]);
  },

  /**
   * Create an element with optional class, text, and attributes
   */
  el(tag, className, text, attrs = {}) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
  },
};
