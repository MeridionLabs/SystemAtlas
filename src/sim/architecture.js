/** The kinds of component that an architecture can have. */
export const COMPONENT_TYPES = Object.freeze([
  'client',
  'load-balancer',
  'server',
  'cache',
  'database',
]);

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function checkId(field, value) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) {
    throw new RangeError(
      `${field} must be lowercase letters and numbers joined by single hyphens, such as "app-1".`
    );
  }
}

/** Returns a frozen component, or throws a RangeError that names the wrong field. */
export function createComponent({ id, type, latencyMs, capacityRps }) {
  checkId('id', id);

  if (!COMPONENT_TYPES.includes(type)) {
    throw new RangeError(`type must be one of: ${COMPONENT_TYPES.join(', ')}.`);
  }

  if (!Number.isFinite(latencyMs) || latencyMs < 0) {
    throw new RangeError('latencyMs must be a finite number of 0 or more.');
  }

  if (!Number.isFinite(capacityRps) || capacityRps <= 0) {
    throw new RangeError('capacityRps must be a finite number above 0.');
  }

  return Object.freeze({ id, type, latencyMs, capacityRps });
}

/** Returns a frozen connection, or throws a RangeError that names the wrong field. */
export function createConnection({ from, to }) {
  checkId('from', from);
  checkId('to', to);

  return Object.freeze({ from, to });
}

/**
 * Returns a frozen architecture made of checked copies of the components and connections.
 * It does not check the design as a whole, such as a connection to a missing component.
 */
export function createArchitecture({ components, connections }) {
  return Object.freeze({
    components: Object.freeze(components.map((component) => createComponent(component))),
    connections: Object.freeze(connections.map((connection) => createConnection(connection))),
  });
}
