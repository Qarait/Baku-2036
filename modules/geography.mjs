// All coordinates are GeoJSON [longitude, latitude] pairs. Distances are in km.
export const CENTRE = [49.841, 40.373];
export const AIRPORT = [50.046, 40.467];
// Match unmarked points only within the innermost distance ring.
export const NEARBY_ZONE_KM = 2;

export const featureCollection = features => ({ type: 'FeatureCollection', features });
export const pointFeature = (coords, properties) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: coords },
  properties: properties || {}
});
export const lineFeature = (coords, properties) => ({
  type: 'Feature',
  geometry: { type: 'LineString', coordinates: coords },
  properties: properties || {}
});

export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const lat1 = a[1] * rad;
  const lat2 = b[1] * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function distanceRing(center, radiusKm, steps = 72) {
  const latRad = (center[1] * Math.PI) / 180;
  const dLat = radiusKm / 111.32;
  const dLon = radiusKm / (111.32 * Math.max(0.2, Math.cos(latRad)));
  const coordinates = [];
  for (let i = 0; i <= steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    coordinates.push([center[0] + dLon * Math.cos(angle), center[1] + dLat * Math.sin(angle)]);
  }
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [coordinates] }, properties: { radiusKm } };
}

export function nearestZone(coords, zones) {
  let nearest = null;
  for (const zone of zones) {
    const distance = distanceKm(coords, zone.coords);
    if (!nearest || distance < nearest.distance) nearest = { zone, distance };
  }
  return nearest && nearest.distance <= NEARBY_ZONE_KM ? nearest : null;
}

function metroStationNameKey(station) {
  return String(station.nameEn || station.nameTr || '')
    .trim()
    .toLocaleLowerCase();
}

function metroStationKey(station) {
  const name = metroStationNameKey(station);
  const coords = (station.coords || []).map(value => Number(value).toFixed(6)).join(',');
  return name + '|' + coords;
}

function isScenarioMetroRecord(station) {
  return (
    String(station.source || '')
      .trim()
      .toLocaleLowerCase() === 'baku 2036 scenario layer'
  );
}

export function isImportedMetroRecord(station) {
  return /^openstreetmap\b/i.test(String(station.source || '').trim());
}

// Resolve imported duplicates before filtering by year, so a planned station
// cannot appear operational early through an OpenStreetMap record.
export function metroStations(stations = []) {
  // Imported facilities can include maintenance depots and separate exit
  // nodes. Only stations belong in the distance, map and timeline datasets.
  const passengerStops = stations.filter(station => (station.facility ?? 'station') === 'station');
  const scenarioNames = new Set(passengerStops.filter(isScenarioMetroRecord).map(metroStationNameKey));
  const unique = new Map();
  for (const station of passengerStops) {
    if (isImportedMetroRecord(station) && scenarioNames.has(metroStationNameKey(station))) continue;
    const key = metroStationKey(station);
    const existing = unique.get(key);
    if (!existing || (station.status === 'planned' && existing.status !== 'planned')) unique.set(key, station);
  }
  return [...unique.values()];
}

export function activeMetroStations(stations, year) {
  return metroStations(stations).filter(station => Number(station.builtYear) <= year);
}

export function nearestStation(coords, stations, year) {
  let nearest = null;
  for (const station of activeMetroStations(stations, year)) {
    const distance = distanceKm(coords, station.coords);
    if (!nearest || distance < nearest.distance) nearest = { station, distance };
  }
  return nearest;
}

function ringArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i += 1) area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return Math.abs(area) / 2;
}

function ringCentroid(ring) {
  let area = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const cross = ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    area += cross;
    x += (ring[i][0] + ring[i + 1][0]) * cross;
    y += (ring[i][1] + ring[i + 1][1]) * cross;
  }
  if (!area) return ring[0];
  return [x / (3 * area), y / (3 * area)];
}

export function adminLabelFeatures(admin) {
  const features = (admin?.features || [])
    .map(feature => {
      const polygons =
        feature.geometry?.type === 'MultiPolygon' ? feature.geometry.coordinates : [feature.geometry?.coordinates];
      const outer = polygons
        .filter(polygon => Array.isArray(polygon?.[0]) && polygon[0].length > 2)
        .sort((a, b) => ringArea(b[0]) - ringArea(a[0]))[0]?.[0];
      return outer ? pointFeature(ringCentroid(outer), { ...feature.properties }) : null;
    })
    .filter(Boolean);
  return featureCollection(features);
}

function pointInRing(point, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0],
      yi = ring[i][1];
    const xj = ring[j][0],
      yj = ring[j][1];
    const crosses = yi > point[1] !== yj > point[1] && point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function pointInGeometry(point, geometry) {
  if (!geometry) return false;
  if (geometry.type === 'Polygon')
    return (
      pointInRing(point, geometry.coordinates[0]) &&
      !geometry.coordinates.slice(1).some(ring => pointInRing(point, ring))
    );
  if (geometry.type === 'MultiPolygon')
    return geometry.coordinates.some(polygon => pointInGeometry(point, { type: 'Polygon', coordinates: polygon }));
  return false;
}

export function findAdministrativeProperties(point, admin) {
  const feature = admin.features.find(candidate => pointInGeometry(point, candidate.geometry));
  return feature ? feature.properties : null;
}
