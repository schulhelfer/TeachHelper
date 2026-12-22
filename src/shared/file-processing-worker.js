import { prepareDocxTemplate } from "./docx-template.js";

function bytes(value) {
  return value instanceof Uint8Array ? value : new Uint8Array(value || []);
}

async function handle(task, payload) {
  if (task === "docx-prepare") {
    return { prepared: await prepareDocxTemplate(bytes(payload.template)) };
  }
  throw new Error("Unbekannte Dateiverarbeitung.");
}

self.onmessage = async ({ data }) => {
  try {
    const value = await handle(data?.task, data?.payload || {});
    const transfer = [];
    const collect = (item) => {
      if (item instanceof Uint8Array) transfer.push(item.buffer);
      else if (Array.isArray(item)) item.forEach(collect);
      else if (item && typeof item === "object") Object.values(item).forEach(collect);
    };
    collect(value);
    self.postMessage({ type: "result", value }, transfer);
  } catch (error) {
    self.postMessage({ type: "error", message: error?.message || "Dateiverarbeitung ist fehlgeschlagen." });
  }
};
