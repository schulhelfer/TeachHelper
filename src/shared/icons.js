export function createIcon(name, doc = document) {
  const icon = doc.createElement('span');
  icon.className = 'app-icon';
  icon.dataset.icon = name;
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

export function setIcon(element, name) {
  element.replaceChildren(createIcon(name, element.ownerDocument));
  return element;
}

export function createSidebarRowLabel(text, doc = document) {
  const label = doc.createElement('span');
  label.className = 'sidebar-row-label';
  label.textContent = text;
  return label;
}
