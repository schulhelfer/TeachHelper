import { createParentMessageLink } from './module-frame-bridge.js';

export const EXPLANATORY_TOOLTIPS_STORAGE_KEY = 'teachhelper:explanatory-tooltips';
export const EXPLANATORY_TOOLTIPS_CHANGE_EVENT = 'classroom:explanatory-tooltips-change';
export const EXPLANATORY_TOOLTIPS_APPLY_EVENT = 'classroom:explanatory-tooltips-apply';

const DISABLED_VALUE = 'off';
const ENABLED_VALUE = 'on';

export function readExplanatoryTooltipsEnabled(windowRef = globalThis.window) {
  try {
    return windowRef?.localStorage?.getItem(EXPLANATORY_TOOLTIPS_STORAGE_KEY) !== DISABLED_VALUE;
  } catch {
    return true;
  }
}

export function writeExplanatoryTooltipsEnabled(enabled, windowRef = globalThis.window) {
  const normalized = Boolean(enabled);
  try {
    windowRef?.localStorage?.setItem(
      EXPLANATORY_TOOLTIPS_STORAGE_KEY,
      normalized ? ENABLED_VALUE : DISABLED_VALUE,
    );
  } catch {
  }
  windowRef?.dispatchEvent?.(new CustomEvent(EXPLANATORY_TOOLTIPS_CHANGE_EVENT, {
    detail: { enabled: normalized },
  }));
  return normalized;
}

function createParentPreferenceHandler(windowRef, listener) {
  const frameNonce = new URLSearchParams(String(windowRef.location?.hash || '').replace(/^#/, ''))
    .get('moduleFrameNonce') || '';
  const parentLink = createParentMessageLink({
    parentOrigin: new URL(import.meta.url).origin,
    frameNonce,
  });
  return (event) => {
    if (event.data?.type !== EXPLANATORY_TOOLTIPS_APPLY_EVENT || !parentLink.accepts(event)) return;
    listener(event.data.detail?.enabled !== false);
  };
}

export function subscribeToExplanatoryTooltips(listener, windowRef = globalThis.window) {
  if (typeof listener !== 'function' || !windowRef?.addEventListener) return () => {};
  const handleChange = (event) => listener(event.detail?.enabled !== false);
  const handleStorage = (event) => {
    if (event.key !== null && event.key !== EXPLANATORY_TOOLTIPS_STORAGE_KEY) return;
    listener(readExplanatoryTooltipsEnabled(windowRef));
  };
  const handleParentMessage = windowRef.origin === 'null'
    ? createParentPreferenceHandler(windowRef, listener)
    : null;
  windowRef.addEventListener(EXPLANATORY_TOOLTIPS_CHANGE_EVENT, handleChange);
  windowRef.addEventListener('storage', handleStorage);
  if (handleParentMessage) windowRef.addEventListener('message', handleParentMessage);
  return () => {
    windowRef.removeEventListener(EXPLANATORY_TOOLTIPS_CHANGE_EVENT, handleChange);
    windowRef.removeEventListener('storage', handleStorage);
    if (handleParentMessage) windowRef.removeEventListener('message', handleParentMessage);
  };
}
