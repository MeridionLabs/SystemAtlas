/** Returns a new architecture with the component added at the end. */
export function addComponent(architecture, component) {
  if (architecture.components.some((item) => item.id === component.id)) {
    throw new RangeError(`"${component.id}" already exists.`);
  }

  return {
    ...architecture,
    components: [...architecture.components, component],
  };
}

/** Returns a new architecture without the component and its connections. */
export function removeComponent(architecture, id) {
  if (!architecture.components.some((item) => item.id === id)) {
    throw new RangeError(`"${id}" does not exist.`);
  }

  return {
    ...architecture,
    components: architecture.components.filter((item) => item.id !== id),
    connections: architecture.connections.filter((link) => link.from !== id && link.to !== id),
  };
}

/** Returns a new architecture with the connection added at the end. */
export function addConnection(architecture, { from, to }) {
  for (const id of [from, to]) {
    if (!architecture.components.some((item) => item.id === id)) {
      throw new RangeError(`"${id}" does not exist.`);
    }
  }

  if (from === to) {
    throw new RangeError(`"${from}" cannot connect to itself.`);
  }

  if (architecture.connections.some((link) => link.from === from && link.to === to)) {
    throw new RangeError(`A connection from "${from}" to "${to}" already exists.`);
  }

  return {
    ...architecture,
    connections: [...architecture.connections, { from, to }],
  };
}

/** Returns a new architecture without the connection. */
export function removeConnection(architecture, { from, to }) {
  const matches = (link) => link.from === from && link.to === to;

  if (!architecture.connections.some(matches)) {
    throw new RangeError(`There is no connection from "${from}" to "${to}".`);
  }

  return {
    ...architecture,
    connections: architecture.connections.filter((link) => !matches(link)),
  };
}
