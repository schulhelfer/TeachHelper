export async function loadModuleStyles(moduleName) {
  const pageUrl = new URL(`/src/modules/${moduleName}/app.html`, location.origin);
  const markup = await (await fetch(pageUrl)).text();
  const page = new DOMParser().parseFromString(markup, 'text/html');
  const links = [...page.querySelectorAll('link[rel="stylesheet"]')].map((source) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL(source.getAttribute('href'), pageUrl).href;
    return link;
  });
  const loaded = links.map((link) => new Promise((resolve, reject) => {
    link.onload = resolve;
    link.onerror = reject;
  }));
  document.head.append(...links);
  await Promise.all(loaded);
}

export function resolveColor(value) {
  const probe = document.createElement('span');
  probe.style.color = value;
  document.body.append(probe);
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
}
