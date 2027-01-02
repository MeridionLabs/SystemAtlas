const MIN_NODES = 3;

function cloneNodes(cluster) {
  return cluster.nodes.map((node) => ({ ...node }));
}

function getNodeIndex(nodes, id) {
  const index = nodes.findIndex((node) => node.id === id);
  if (index === -1) {
    throw new RangeError(`Unknown node id: ${id}.`);
  }
  return index;
}

function getReachableOnlineNodes(nodes, sender) {
  return nodes.filter(
    (node) => node.id !== sender.id && node.online && node.group === sender.group
  );
}

/**
 * Create a new cluster with one follower node per election timeout.
 * Node IDs start at 0, terms start at 0, and all nodes begin online in group 0.
 * @param {number[]} timeouts - Distinct integer timeouts >= 2 (at least 3 nodes).
 * @returns {{ nodes: Array<{ id: number, timeout: number, ticksLeft: number, role: string, term: number, online: boolean, group: number }> }}
 */
export function createCluster(timeouts) {
  if (!Array.isArray(timeouts) || timeouts.length < MIN_NODES) {
    throw new RangeError(`Cluster must contain at least ${MIN_NODES} nodes.`);
  }

  const seen = new Set();
  const nodes = [];

  for (let id = 0; id < timeouts.length; id += 1) {
    const timeout = timeouts[id];
    if (typeof timeout !== 'number' || !Number.isInteger(timeout) || timeout < 2) {
      throw new RangeError(`Timeout for node ${id} must be an integer of at least 2.`);
    }
    if (seen.has(timeout)) {
      throw new RangeError(`Duplicate timeout value: ${timeout}.`);
    }
    seen.add(timeout);

    nodes.push({
      id,
      timeout,
      ticksLeft: timeout,
      role: 'follower',
      term: 0,
      online: true,
      group: 0,
    });
  }

  return { nodes };
}

/**
 * Advance the cluster simulation by one tick without mutating the input cluster.
 * Order: leader heartbeats, timer countdown, elections (by ascending ID), voting, leader selection.
 * @param {{ nodes: Array<object> }} cluster - Current cluster state.
 * @returns {{ nodes: Array<object> }} Next cluster state.
 */
export function tick(cluster) {
  const nodes = cloneNodes(cluster);
  const resetIds = new Set();
  const majority = Math.floor(nodes.length / 2) + 1;
  const sortedNodes = [...nodes].sort((a, b) => a.id - b.id);

  // Step 1 — Leader heartbeats
  for (const leader of sortedNodes) {
    if (!leader.online || leader.role !== 'leader') {
      continue;
    }

    const reached = getReachableOnlineNodes(nodes, leader);
    let highestTerm = leader.term;
    for (const node of reached) {
      if (node.term > highestTerm) {
        highestTerm = node.term;
      }
    }

    if (highestTerm > leader.term) {
      leader.role = 'follower';
      leader.term = highestTerm;
      leader.ticksLeft = leader.timeout;
      resetIds.add(leader.id);
    } else {
      for (const node of reached) {
        node.role = 'follower';
        node.term = leader.term;
        node.ticksLeft = node.timeout;
        resetIds.add(node.id);
      }
    }
  }

  // Step 2 — Timer countdown
  for (const node of nodes) {
    if (!node.online || node.role === 'leader' || resetIds.has(node.id)) {
      continue;
    }
    if (node.ticksLeft > 0) {
      node.ticksLeft -= 1;
    }
  }

  // Steps 3, 4, and 5 — Elections, voting, and leader selection in ascending ID order
  for (const candidate of sortedNodes) {
    if (!candidate.online || candidate.role === 'leader' || candidate.ticksLeft !== 0) {
      continue;
    }

    candidate.role = 'candidate';
    candidate.term += 1;
    candidate.ticksLeft = candidate.timeout;

    let votes = 1;
    const reached = getReachableOnlineNodes(sortedNodes, candidate);

    for (const voter of reached) {
      if (voter.term > candidate.term) {
        candidate.role = 'follower';
        candidate.term = voter.term;
        break;
      }
      if (voter.term < candidate.term) {
        voter.role = 'follower';
        voter.term = candidate.term;
        voter.ticksLeft = voter.timeout;
        votes += 1;
      }
    }

    if (candidate.role === 'candidate' && votes >= majority) {
      candidate.role = 'leader';
    }
  }

  return { nodes };
}

/**
 * Mark the given node offline and demote it to follower without mutating the input cluster.
 * @param {{ nodes: Array<object> }} cluster - Current cluster state.
 * @param {number} id - Node ID to stop.
 * @returns {{ nodes: Array<object> }} Updated cluster state.
 */
export function stopNode(cluster, id) {
  const nodes = cloneNodes(cluster);
  const index = getNodeIndex(nodes, id);
  nodes[index].online = false;
  nodes[index].role = 'follower';
  return { nodes };
}

/**
 * Bring the given node back online as a follower with a reset timer without mutating the input.
 * @param {{ nodes: Array<object> }} cluster - Current cluster state.
 * @param {number} id - Node ID to start.
 * @returns {{ nodes: Array<object> }} Updated cluster state.
 */
export function startNode(cluster, id) {
  const nodes = cloneNodes(cluster);
  const index = getNodeIndex(nodes, id);
  nodes[index].online = true;
  nodes[index].role = 'follower';
  nodes[index].ticksLeft = nodes[index].timeout;
  return { nodes };
}

/**
 * Assign each node to a network partition group without mutating the input cluster.
 * @param {{ nodes: Array<object> }} cluster - Current cluster state.
 * @param {number[]} groups - Non-negative integer group ID for each node in cluster order.
 * @returns {{ nodes: Array<object> }} Updated cluster state.
 */
export function splitNetwork(cluster, groups) {
  if (!Array.isArray(groups) || groups.length !== cluster.nodes.length) {
    throw new RangeError(`Groups must be an array with length ${cluster.nodes.length}.`);
  }

  const nodes = cluster.nodes.map((node, index) => {
    const group = groups[index];
    if (typeof group !== 'number' || !Number.isInteger(group) || group < 0) {
      throw new RangeError(`Group for node ${node.id} must be a non-negative integer.`);
    }
    return { ...node, group };
  });

  return { nodes };
}
