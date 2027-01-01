export const FILE_VERSION = 1;

/**
 * Serialize an architecture as an indented, versioned JSON file.
 * @param {{ components: object[], connections: object[] }} architecture
 * @returns {string}
 */
export function architectureToText({ components, connections }) {
  return JSON.stringify({ version: FILE_VERSION, components, connections }, null, 2);
}

/**
 * Parse and validate a saved architecture and return its supported fields.
 * @param {string} text
 * @returns {{ components: object[], connections: object[] }}
 */
export function textToArchitecture(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }

  if (file?.version !== FILE_VERSION) {
    throw new Error('This file version is not supported.');
  }

  if (!Array.isArray(file.components) || !Array.isArray(file.connections)) {
    throw new Error('This file must contain components and connections.');
  }

  const components = file.components.map((component, index) => {
    const { id, type, latencyMs, capacityRps } = component ?? {};
    if (
      !isNonEmptyText(id) ||
      !isNonEmptyText(type) ||
      !Number.isFinite(latencyMs) ||
      !Number.isFinite(capacityRps)
    ) {
      throw new Error(`Component ${index + 1} is missing a field or has a wrong value.`);
    }
    return { id, type, latencyMs, capacityRps };
  });

  const connections = file.connections.map((connection, index) => {
    const { from, to } = connection ?? {};
    if (!isNonEmptyText(from) || !isNonEmptyText(to)) {
      throw new Error(`Connection ${index + 1} is missing a field or has a wrong value.`);
    }
    return { from, to };
  });

  return { components, connections };
}

function isNonEmptyText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}
