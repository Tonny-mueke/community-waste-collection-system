// Orders collection stops to shorten the trip.
// Uses straight-line distance, so it does not account for roads or traffic.
function distance(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const hasPosition = (stop) =>
  stop && stop.latitude !== null && stop.longitude !== null &&
  stop.latitude !== undefined && stop.longitude !== undefined;

const asPoint = (stop) => ({ latitude: Number(stop.latitude), longitude: Number(stop.longitude) });

function length(start, order) {
  let total = 0;
  let previous = start;
  for (const stop of order) {
    if (previous) total += distance(previous, asPoint(stop));
    previous = asPoint(stop);
  }
  return total;
}

// Nearest stop first, then reverse sections while that shortens the route (2-opt).
function planRoute(stops, origin) {
  const start = hasPosition(origin) ? asPoint(origin) : null;
  const remaining = stops.filter(hasPosition);
  const unknown = stops.filter((stop) => !hasPosition(stop));
  let order = [];
  let current = start;

  while (remaining.length) {
    let best = 0;
    if (current) {
      for (let i = 1; i < remaining.length; i += 1) {
        if (distance(current, asPoint(remaining[i])) < distance(current, asPoint(remaining[best]))) best = i;
      }
    }
    const [next] = remaining.splice(best, 1);
    order.push(next);
    current = asPoint(next);
  }

  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < order.length - 1; i += 1) {
      for (let j = i + 1; j < order.length; j += 1) {
        const trial = [...order.slice(0, i), ...order.slice(i, j + 1).reverse(), ...order.slice(j + 1)];
        if (length(start, trial) < length(start, order) - 0.001) {
          order = trial;
          improved = true;
        }
      }
    }
  }

  return { stops: [...order, ...unknown], distanceKm: Number(length(start, order).toFixed(1)) };
}

module.exports = { planRoute };
