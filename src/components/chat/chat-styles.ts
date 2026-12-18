export const CHAT_COLORS = {
  bg: '#101114',
  sidebar: '#151619',
  panel: '#1C1E21',
  input: '#0B0C0E',
  green: '#3b82f6',
  accent: '#0ea5e9',
  myBubble: '#2563eb',
  theirBubble: '#1C1E21',
};

export const EMOJIS = [
  '😀',
  '😃',
  '😄',
  '😁',
  '😆',
  '😅',
  '😂',
  '🤣',
  '😊',
  '😇',
  '🙂',
  '🙃',
  '😉',
  '😍',
  '🥰',
  '😘',
  '😋',
  '😛',
  '😜',
  '🤪',
  '🤩',
  '🥳',
  '😎',
  '🤓',
  '😏',
  '😒',
  '😔',
  '😟',
  '😢',
  '😭',
  '😤',
  '😠',
  '🤬',
  '🤯',
  '😱',
  '😨',
  '😰',
  '😥',
  '🤗',
  '🤔',
  '🤭',
  '🤫',
  '🙄',
  '😮',
  '🥱',
  '😴',
  '🤤',
  '😇',
  '👍',
  '👎',
  '👌',
  '✌️',
  '🤞',
  '🤟',
  '🤙',
  '👋',
  '✋',
  '🖐️',
  '💪',
  '🙏',
  '🤝',
  '👏',
  '🙌',
  '🤲',
  '❤️',
  '🧡',
  '💛',
  '💚',
  '💙',
  '💜',
  '🖤',
  '🤍',
  '💕',
  '💞',
  '💓',
  '💗',
  '💖',
  '💘',
  '💝',
  '💔',
  '🔥',
  '⭐',
  '✨',
  '💥',
  '🎉',
  '🎊',
  '🎈',
  '🏆',
  '💯',
  '✅',
  '❌',
  '❓',
  '💬',
  '🔔',
  '🎁',
  '🌈',
  '☀️',
  '🌙',
  '⚡',
  '💫',
  '🌸',
  '🍕',
  '🍔',
  '🍺',
  '🎵',
  '🎶',
  '🚀',
  '⚽',
  '🏀',
  '🎮',
  '📱',
  '💻',
];

export const CHAT_PAGE_CSS = `
  @keyframes wa-pulse { 0%,100%{opacity:1}50%{opacity:0.35} }
  @keyframes wa-slideRight { from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1} }
  @keyframes wa-fadeUp { from{transform:translateY(6px);opacity:0}to{transform:translateY(0);opacity:1} }
  @keyframes wa-spin { to{transform:rotate(360deg)} }
  .animate-spin { animation: wa-spin 1s linear infinite; }
  .wa-chat-item:hover { background: #1f2d35 !important; }
  .wa-hover-btns { opacity:0; transition:opacity 0.15s; pointer-events:none; }
  .wa-bubble-row:hover .wa-hover-btns { opacity:1; pointer-events:all; }
  .wa-filter-tab { cursor:pointer;transition:all 0.15s ease; }
  .wa-filter-tab:not(.is-active):hover { background:rgba(255,255,255,0.1) !important;color:#f8fafc !important; }
  textarea { resize:none; scrollbar-width:none; }
  textarea::-webkit-scrollbar { display:none; }
  .wa-ctx-item:hover { background:rgba(255,255,255,0.07) !important; }
  .chat-override { margin:-2rem; }
  .chat-main-pane { position: relative; }
  @media (max-width: 768px) {
    body:has(.chat-override) { overflow-x: clip; }
    .chat-override { margin: -1.25rem; grid-template-columns: minmax(0, 1fr) !important; overflow-x: clip !important; height: calc(100dvh - var(--header-height) - var(--bottomnav-height, 60px) - env(safe-area-inset-bottom)) !important; }
    .chat-list-pane, .chat-main-pane { min-width: 0; }
    .wa-chat-header { padding: 0.5rem 0.6rem !important; }
    .wa-composer { flex-shrink: 0; padding: 0.5rem 0.6rem calc(0.5rem + env(safe-area-inset-bottom)) !important; gap: 0.45rem !important; }
    .wa-composer textarea { min-width: 0; }
    .wa-quick-label { display: none; }
    .chat-override .chat-main-pane { display: none !important; }
    .chat-override.has-chat .chat-main-pane { display: flex !important; }
    .chat-override.has-chat .chat-list-pane { display: none !important; }
    .chat-info-drawer { position: absolute !important; right: 0; top: 0; bottom: 0; width: min(350px, 92vw) !important; z-index: 40; box-shadow: -12px 0 32px rgba(0,0,0,0.45); }
    .wa-status-modal { width: 95vw !important; height: auto !important; max-height: 92dvh; overflow-y: auto !important; grid-template-columns: 1fr !important; }
    .wa-messages { padding: 0.55rem 0.6rem !important; }
    .wa-bubble-wrap { max-width: 85% !important; }
    .wa-bubble { padding: 0.34rem 0.55rem 0.3rem !important; box-shadow: 0 1px 2px rgba(0,0,0,0.4) !important; }
    .wa-bubble-row .wa-hover-btns { display: none !important; }
  }
`;
