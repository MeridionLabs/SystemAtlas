function assertRequestNumber(requestNumber) {
  if (!Number.isInteger(requestNumber) || requestNumber < 0) {
    throw new RangeError('requestNumber must be a whole number of 0 or more');
  }
}

function getHealthyServers(servers) {
  return servers.filter((server) => server.healthy !== false);
}

export function roundRobin(servers, requestNumber) {
  assertRequestNumber(requestNumber);
  const healthy = getHealthyServers(servers);
  if (healthy.length === 0) {
    return null;
  }
  return healthy[requestNumber % healthy.length].id;
}

export function weightedRoundRobin(servers, requestNumber) {
  assertRequestNumber(requestNumber);
  const healthy = getHealthyServers(servers);
  if (healthy.length === 0) {
    return null;
  }

  let totalWeight = 0;
  for (const server of healthy) {
    if (!Number.isInteger(server.weight) || server.weight < 1) {
      throw new RangeError('weight must be a whole number of 1 or more');
    }
    totalWeight += server.weight;
  }

  let slot = requestNumber % totalWeight;
  for (const server of healthy) {
    if (slot < server.weight) {
      return server.id;
    }
    slot -= server.weight;
  }

  return healthy[0].id;
}

export function leastConnections(servers) {
  const healthy = getHealthyServers(servers);
  if (healthy.length === 0) {
    return null;
  }

  let best = healthy[0];
  for (let i = 1; i < healthy.length; i += 1) {
    if (healthy[i].activeConnections < best.activeConnections) {
      best = healthy[i];
    }
  }
  return best.id;
}
