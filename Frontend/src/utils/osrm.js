/**
 * Straight-line fallback distance (Haversine formula) in km.
 */
export function calculateHaversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

/**
 * Fetches real road route from OSRM.
 * IMPORTANT: OSRM expects coordinates in (longitude, latitude) order!
 */
export async function fetchOsrmRoute(startLat, startLng, endLat, endLng) {
  const sLat = Number(startLat);
  const sLng = Number(startLng);
  const eLat = Number(endLat);
  const eLng = Number(endLng);

  const url =
    `https://router.project-osrm.org/route/v1/driving/` +
    `${sLng},${sLat};${eLng},${eLat}` +
    `?overview=full&geometries=geojson`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);

    const data = await res.json();
    if (!data.routes || data.routes.length === 0) {
      throw new Error('No road route found');
    }

    const route = data.routes[0];
    // Convert GeoJSON [lng, lat] -> Leaflet [lat, lng]
    const coordinates = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    const distanceKm = Number((route.distance / 1000).toFixed(2));
    const durationMin = Math.round(route.duration / 60);

    return {
      coordinates,
      distanceKm,
      durationMin,
      isFallback: false,
    };
  } catch (err) {
    console.warn('OSRM unavailable, using straight-line fallback:', err.message);
    return {
      coordinates: [
        [sLat, sLng],
        [eLat, eLng],
      ],
      distanceKm: calculateHaversineKm(sLat, sLng, eLat, eLng),
      durationMin: null,
      isFallback: true,
    };
  }
}