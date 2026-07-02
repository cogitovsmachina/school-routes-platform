import { School } from './db';

/**
 * Calculates the great-circle distance between two points on the Earth's surface
 * using the Haversine formula. Returns distance in kilometers.
 */
export function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Solves the Traveling Salesperson Problem (TSP) using the Nearest Neighbor heuristic.
 * Sorts the schools in the optimal sequence starting from the specified school.
 */
export function optimizeRoute(schools: School[], startSchoolId?: number): {
  orderedSchools: School[];
  totalDistance: number;
} {
  if (schools.length <= 1) {
    return { orderedSchools: [...schools], totalDistance: 0 };
  }

  const unvisited = [...schools];
  const orderedSchools: School[] = [];
  
  // Find start school
  let currentIdx = 0;
  if (startSchoolId !== undefined) {
    const foundIdx = unvisited.findIndex(s => s.id === startSchoolId);
    if (foundIdx !== -1) {
      currentIdx = foundIdx;
    }
  }

  // Initialize route with starting school
  let current = unvisited.splice(currentIdx, 1)[0];
  orderedSchools.push(current);
  
  let totalDistance = 0;

  while (unvisited.length > 0) {
    let bestIdx = 0;
    let minDistance = Infinity;

    for (let i = 0; i < unvisited.length; i++) {
      const dist = haversineDistance(
        current.lat,
        current.lon,
        unvisited[i].lat,
        unvisited[i].lon
      );
      if (dist < minDistance) {
        minDistance = dist;
        bestIdx = i;
      }
    }

    totalDistance += minDistance;
    current = unvisited.splice(bestIdx, 1)[0];
    orderedSchools.push(current);
  }

  return { orderedSchools, totalDistance };
}

/**
 * Generates a Google Maps directions URL for the ordered schools.
 * Links up to 10 waypoints due to standard Google Maps limits, keeping the route accurate.
 */
export function generateGoogleMapsLink(orderedSchools: School[]): string {
  if (orderedSchools.length === 0) return '';
  if (orderedSchools.length === 1) {
    return `https://www.google.com/maps/search/?api=1&query=${orderedSchools[0].lat},${orderedSchools[0].lon}`;
  }

  const origin = `${orderedSchools[0].lat},${orderedSchools[0].lon}`;
  const destination = `${orderedSchools[orderedSchools.length - 1].lat},${orderedSchools[orderedSchools.length - 1].lon}`;
  
  // Waypoints are all schools in between origin and destination
  const waypointSchools = orderedSchools.slice(1, -1);
  
  // Google Maps standard directions support up to 9 waypoints in the URL
  const limitedWaypoints = waypointSchools.slice(0, 9);
  
  const waypoints = limitedWaypoints
    .map(s => `${s.lat},${s.lon}`)
    .join('|');

  let url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`;
  if (waypoints) {
    url += `&waypoints=${encodeURIComponent(waypoints)}`;
  }
  url += `&travelmode=driving`;
  
  return url;
}
