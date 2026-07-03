import type { IntegrationProvider, LiveIntegrationPageData } from "../lib/types";
import { createElement, mountChildren } from "../lib/dom";
import { FreshnessStamp } from "./FreshnessStamp";

function statusLabel(status: IntegrationProvider["status"]): string {
  if (status === "connected") {
    return "Connected";
  }
  if (status === "error") {
    return "Unavailable";
  }
  if (status === "api-key-required") {
    return "API Key Required";
  }
  return "Unavailable";
}

function ProviderRow(provider: IntegrationProvider): HTMLElement {
  const row = createElement("article", "integration-row interactive-card");
  row.dataset.providerId = provider.id;

  const providerCell = createElement("div", "integration-provider-cell");
  mountChildren(providerCell, [
    createElement("strong", "", provider.name),
    createElement("p", "", provider.purpose)
  ]);

  const status = createElement("span", `integration-status ${provider.status}`, statusLabel(provider.status));
  const key = createElement("span", `key-status ${provider.apiKeyConfigured ? "yes" : "no"}`, provider.apiKeyConfigured ? "Yes" : "No");
  const updated = createElement("span", "integration-updated", provider.lastUpdated);

  const actions = createElement("div", "integration-actions");
  const test = createElement("button", "button button-ghost integration-button", provider.testActionLabel);
  test.type = "button";
  test.disabled = true;
  const refresh = createElement("button", "button button-primary integration-button", provider.refreshActionLabel);
  refresh.type = "button";
  refresh.disabled = true;
  mountChildren(actions, [test, refresh]);

  mountChildren(row, [providerCell, status, key, updated, actions]);
  return row;
}

export function LiveIntegrationsPage(data: LiveIntegrationPageData): HTMLElement {
  const page = createElement("main", "main-content page-content integrations-page");

  const header = createElement("section", "page-hero panel integrations-hero");
  const titleBlock = createElement("div", "section-title-block");
  mountChildren(titleBlock, [
    createElement("p", "eyebrow", data.eyebrow),
    createElement("h1", "page-title", data.title),
    createElement("p", "page-summary", data.summary),
    FreshnessStamp(data.freshness)
  ]);

  const summary = createElement("div", "integration-summary");
  const connectedCount = data.providers.filter((provider) => provider.status === "connected").length;
  const unavailableCount = data.providers.filter((provider) => provider.status === "error").length;
  const keyCount = data.providers.filter((provider) => provider.apiKeyConfigured).length;
  [
    ["Providers", `${data.providers.length}`],
    ["Connected", `${connectedCount}`],
    ["Unavailable", `${unavailableCount}`],
    ["API Keys", `${keyCount}/${data.providers.length}`]
  ].forEach(([label, value]) => {
    const tile = createElement("div", "integration-summary-tile");
    mountChildren(tile, [createElement("span", "", label), createElement("strong", "", value)]);
    summary.appendChild(tile);
  });

  mountChildren(header, [titleBlock, summary]);

  const table = createElement("section", "panel integrations-table");
  const tableHead = createElement("div", "integration-row integration-head");
  ["Provider", "Status", "API Key Configured", "Last Updated", "Actions"].forEach((label) => {
    tableHead.appendChild(createElement("span", "", label));
  });
  table.appendChild(tableHead);
  data.providers.forEach((provider) => table.appendChild(ProviderRow(provider)));

  return mountChildren(page, [header, table]);
}
