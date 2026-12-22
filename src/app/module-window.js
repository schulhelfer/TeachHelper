import {
  TAB_GROUPS,
  TAB_QR,
  TAB_RANDOM_PICKER,
  TAB_WORK_PHASE,
} from '../shell/tabs.js';

const MODULE_WINDOW_TAB_PARAM = 'tab';
const MODULE_WINDOW_MODE_PARAM = 'window';
const MODULE_WINDOW_MODE_VALUE = 'module';

export const TEAR_OFF_TABS = new Set([
  TAB_GROUPS,
  TAB_RANDOM_PICKER,
  TAB_WORK_PHASE,
  TAB_QR,
]);

const WINDOW_SIZE = { width: 1280, height: 860 };

export function isTearOffTab(tab) {
  return TEAR_OFF_TABS.has(String(tab || ''));
}

export function readModuleWindowRequest(locationLike = null) {
  const search = String(locationLike?.search || '');
  let params;
  try {
    params = new URLSearchParams(search);
  } catch {
    return { tab: '', isModuleWindow: false };
  }
  const requestedTab = String(params.get(MODULE_WINDOW_TAB_PARAM) || '');
  return {
    tab: isTearOffTab(requestedTab) ? requestedTab : '',
    isModuleWindow: params.get(MODULE_WINDOW_MODE_PARAM) === MODULE_WINDOW_MODE_VALUE,
  };
}

export function buildModuleWindowUrl(tab, baseHref) {
  const url = new URL('./', baseHref);
  url.searchParams.set(MODULE_WINDOW_TAB_PARAM, tab);
  url.searchParams.set(MODULE_WINDOW_MODE_PARAM, MODULE_WINDOW_MODE_VALUE);
  return url.href;
}

export function getModuleWindowName(tab) {
  return `teachhelper-tab-${tab}`;
}

export function computeModuleWindowPlacement({
  screenX = 0,
  screenY = 0,
  availLeft = 0,
  availTop = 0,
  availWidth = 0,
  availHeight = 0,
} = {}) {
  const boundsWidth = Number(availWidth) > 0 ? Math.round(Number(availWidth)) : WINDOW_SIZE.width;
  const boundsHeight = Number(availHeight) > 0 ? Math.round(Number(availHeight)) : WINDOW_SIZE.height;
  const left = Number.isFinite(Number(availLeft)) ? Math.round(Number(availLeft)) : 0;
  const top = Number.isFinite(Number(availTop)) ? Math.round(Number(availTop)) : 0;
  const width = Math.min(WINDOW_SIZE.width, boundsWidth);
  const height = Math.min(WINDOW_SIZE.height, boundsHeight);
  const clamp = (value, min, max) => Math.round(Math.min(Math.max(value, min), max));
  return {
    width,
    height,
    left: clamp(Number(screenX) - width / 2, left, left + boundsWidth - width),
    top: clamp(Number(screenY) - 32, top, top + boundsHeight - height),
  };
}

export function openModuleWindow(tab, { screenX = 0, screenY = 0, windowRef = window } = {}) {
  if (!isTearOffTab(tab) || !windowRef) return null;
  const placement = computeModuleWindowPlacement({
    screenX,
    screenY,
    availLeft: windowRef.screen?.availLeft,
    availTop: windowRef.screen?.availTop,
    availWidth: windowRef.screen?.availWidth,
    availHeight: windowRef.screen?.availHeight,
  });
  const features = [
    'popup=yes',
    `width=${placement.width}`,
    `height=${placement.height}`,
    `left=${placement.left}`,
    `top=${placement.top}`,
  ].join(',');
  let opened = null;
  try {
    opened = windowRef.open(
      buildModuleWindowUrl(tab, windowRef.location.href),
      getModuleWindowName(tab),
      features,
    );
  } catch {
    return null;
  }
  try {
    opened?.focus();
  } catch {

  }
  return opened;
}
