function zoneValidationError(message) {
  const error = new Error('Zone data validation failed: ' + message);
  error.code = 'zone-data-validation';
  return error;
}

function validateScenarioFactors(atlasZones) {
  const evidenceIds = new Set();
  atlasZones.forEach((zone, zoneIndex) => {
    if (!Array.isArray(zone.evidence) || !zone.evidence.length)
      throw zoneValidationError('zone ' + (zone.id || zoneIndex) + ' has no evidence');
    zone.evidence.forEach((evidence, evidenceIndex) => {
      const evidenceId = typeof evidence?.id === 'string' ? evidence.id.trim() : '';
      if (!evidenceId)
        throw zoneValidationError(
          'zone ' + (zone.id || zoneIndex) + ' evidence ' + evidenceIndex + ' has a missing id'
        );
      if (evidenceIds.has(evidenceId)) throw zoneValidationError('duplicate evidence id ' + evidenceId);
      evidenceIds.add(evidenceId);
    });
  });
  const allowedRoles = new Set(['support', 'risk', 'dependency', 'unknown']);
  atlasZones.forEach((zone, zoneIndex) => {
    if (!Array.isArray(zone.scenarioFactors) || !zone.scenarioFactors.length)
      throw zoneValidationError('zone ' + (zone.id || zoneIndex) + ' has no scenarioFactors');
    const factorIds = new Set();
    zone.scenarioFactors.forEach((factor, factorIndex) => {
      const factorId = typeof factor?.id === 'string' ? factor.id.trim() : '';
      if (!factorId)
        throw zoneValidationError('zone ' + (zone.id || zoneIndex) + ' factor ' + factorIndex + ' has a missing id');
      if (factorIds.has(factorId))
        throw zoneValidationError('zone ' + zone.id + ' has duplicate factor id ' + factorId);
      factorIds.add(factorId);
      if (!allowedRoles.has(factor.role))
        throw zoneValidationError('zone ' + zone.id + ' factor ' + factorId + ' has invalid role ' + factor.role);
      if (!Array.isArray(factor.evidenceIds) || !factor.evidenceIds.length)
        throw zoneValidationError('zone ' + zone.id + ' factor ' + factorId + ' has no evidenceIds');
      factor.evidenceIds.forEach(evidenceId => {
        if (typeof evidenceId !== 'string' || !evidenceIds.has(evidenceId.trim()))
          throw zoneValidationError(
            'zone ' + zone.id + ' factor ' + factorId + ' references unknown evidence ' + evidenceId
          );
      });
      if (typeof factor.en !== 'string' || !factor.en.trim())
        throw zoneValidationError('zone ' + zone.id + ' factor ' + factorId + ' has no English statement');
      if (typeof factor.tr !== 'string' || !factor.tr.trim())
        throw zoneValidationError('zone ' + zone.id + ' factor ' + factorId + ' has no Turkish statement');
    });
  });
}

// These are editorial USD/m² bounds. Missing prices should disable only the
// affected comparisons, leaving the map and the buyer's own inputs usable.
export function validPrice(value) {
  return Number.isFinite(value) && value > 0 && value <= Number.MAX_SAFE_INTEGER;
}

export function zonePriceRange(zone) {
  const bounds = zone.med;
  if (
    !['apt', 'land'].includes(zone.kind) ||
    !Array.isArray(bounds) ||
    bounds.length !== 2 ||
    !bounds.every(validPrice) ||
    bounds[0] > bounds[1]
  )
    return null;
  return bounds;
}

export function hydrateZones(atlasZones) {
  if (!Array.isArray(atlasZones)) throw zoneValidationError('expected an array');
  if (!atlasZones.length) throw zoneValidationError('expected at least 1 zone; received 0');
  validateScenarioFactors(atlasZones);
  const ids = new Set();
  return atlasZones.map((zone, index) => {
    const id = typeof zone?.id === 'string' ? zone.id.trim() : '';
    if (!id) throw zoneValidationError('zone ' + index + ' has a missing id');
    if (ids.has(id)) throw zoneValidationError('duplicate id ' + id);
    ids.add(id);
    const coords = zone.coords;
    if (!Array.isArray(coords) || coords.length < 2 || !Number.isFinite(coords[0]) || !Number.isFinite(coords[1]))
      throw zoneValidationError('zone ' + id + ' has invalid coordinates');
    if (!Number.isFinite(zone.growthPct)) throw zoneValidationError('zone ' + id + ' has invalid growthPct');
    if (zone.growthKind !== undefined && !['land', 'apt'].includes(zone.growthKind))
      throw zoneValidationError('zone ' + id + ' has invalid growthKind');
    return {
      ...zone,
      id,
      med: zonePriceRange(zone),
      mint: validPrice(zone.mint) ? zone.mint : null,
      tier: zone.tier === 'est' ? 'established' : zone.tier === 'fr' ? 'frontier' : zone.tier,
      coords: [coords[0], coords[1]],
      radius: Number(zone.radius) || 10
    };
  });
}

function dataValidationError(dataset, message) {
  const error = new Error(dataset + ' data validation failed: ' + message);
  error.code = 'data-validation';
  return error;
}

export function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateCoordinatePair(coords, dataset, label) {
  if (
    !Array.isArray(coords) ||
    coords.length < 2 ||
    typeof coords[0] !== 'number' ||
    !Number.isFinite(coords[0]) ||
    coords[0] < -180 ||
    coords[0] > 180 ||
    typeof coords[1] !== 'number' ||
    !Number.isFinite(coords[1]) ||
    coords[1] < -90 ||
    coords[1] > 90
  ) {
    throw dataValidationError(dataset, label + ' has invalid coordinates');
  }
}

function validateLineCoordinates(coords, dataset, label) {
  if (!Array.isArray(coords) || coords.length < 2)
    throw dataValidationError(dataset, label + ' needs at least 2 coordinate pairs');
  coords.forEach((pair, index) => validateCoordinatePair(pair, dataset, label + '[' + index + ']'));
}

function validateRing(ring, dataset, label) {
  if (!Array.isArray(ring) || ring.length < 4)
    throw dataValidationError(dataset, label + ' needs at least 4 coordinates');
  ring.forEach((pair, index) => validateCoordinatePair(pair, dataset, label + '[' + index + ']'));
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) throw dataValidationError(dataset, label + ' must be closed');
}

function validatePolygonCoordinates(coordinates, dataset, label) {
  if (!Array.isArray(coordinates) || !coordinates.length)
    throw dataValidationError(dataset, label + ' needs at least 1 ring');
  coordinates.forEach((ring, index) => validateRing(ring, dataset, label + '[' + index + ']'));
}

export function validateAdminData(admin) {
  const dataset = 'Administrative';
  if (
    !isObject(admin) ||
    admin.type !== 'FeatureCollection' ||
    !Array.isArray(admin.features) ||
    !admin.features.length
  )
    throw dataValidationError(dataset, 'expected a non-empty FeatureCollection');
  admin.features.forEach((feature, index) => {
    if (
      !isObject(feature) ||
      feature.type !== 'Feature' ||
      !isObject(feature.properties) ||
      typeof feature.properties.nameEn !== 'string' ||
      !feature.properties.nameEn.trim()
    )
      throw dataValidationError(dataset, 'feature ' + index + ' has invalid properties');
    const geometry = feature.geometry;
    if (
      !isObject(geometry) ||
      !['Polygon', 'MultiPolygon'].includes(geometry.type) ||
      !Array.isArray(geometry.coordinates) ||
      !geometry.coordinates.length
    )
      throw dataValidationError(dataset, 'feature ' + index + ' has invalid geometry');
    if (geometry.type === 'Polygon')
      validatePolygonCoordinates(geometry.coordinates, dataset, 'feature ' + index + '.coordinates');
    else
      geometry.coordinates.forEach((polygon, polygonIndex) =>
        validatePolygonCoordinates(polygon, dataset, 'feature ' + index + '.coordinates[' + polygonIndex + ']')
      );
  });
}

function validateIdentifiedRecords(records, dataset, label, validator) {
  if (!Array.isArray(records) || !records.length)
    throw dataValidationError(dataset, 'expected a non-empty ' + label + ' array');
  const ids = new Set();
  records.forEach((record, index) => {
    if (!isObject(record) || typeof record.id !== 'string' || !record.id.trim())
      throw dataValidationError(dataset, label + ' ' + index + ' has a missing id');
    if (ids.has(record.id)) throw dataValidationError(dataset, 'duplicate ' + label + ' id ' + record.id);
    ids.add(record.id);
    validator(record, index);
  });
}

export function validateMetroData(metro) {
  const dataset = 'Metro';
  if (!isObject(metro)) throw dataValidationError(dataset, 'expected an object');
  validateIdentifiedRecords(metro.lines, dataset, 'line', (line, index) => {
    if (
      typeof line.line !== 'string' ||
      typeof line.color !== 'string' ||
      !['built', 'planned'].includes(line.status) ||
      !Number.isInteger(line.builtYear)
    )
      throw dataValidationError(dataset, 'line ' + index + ' has invalid metadata');
    validateLineCoordinates(line.coordinates, dataset, 'line ' + index + '.coordinates');
  });
  validateIdentifiedRecords(metro.stations, dataset, 'station', (station, index) => {
    if (
      typeof station.nameEn !== 'string' ||
      typeof station.nameTr !== 'string' ||
      (station.facility !== undefined && !['station', 'depot', 'exit'].includes(station.facility)) ||
      typeof station.line !== 'string' ||
      typeof station.color !== 'string' ||
      typeof station.source !== 'string' ||
      !['built', 'planned'].includes(station.status) ||
      !Number.isInteger(station.builtYear)
    )
      throw dataValidationError(dataset, 'station ' + index + ' has invalid metadata');
    validateCoordinatePair(station.coords, dataset, 'station ' + index + '.coords');
  });
}

export function validatePlacesData(places) {
  const dataset = 'Places';
  validateIdentifiedRecords(places, dataset, 'place', (place, index) => {
    if (
      typeof place.nameEn !== 'string' ||
      typeof place.nameTr !== 'string' ||
      typeof place.type !== 'string' ||
      typeof place.source !== 'string'
    )
      throw dataValidationError(dataset, 'place ' + index + ' has invalid metadata');
    validateCoordinatePair(place.coords, dataset, 'place ' + index + '.coords');
  });
}

export async function loadData(fetcher = fetch) {
  const paths = [
    'data/admin-absheron-5dp.geojson',
    'data/metro.json?rev=passenger-stops-1',
    'data/places.json?rev=settlement-2',
    'data/zones.json?rev=projects-2',
    'data/content.json?rev=price-sources-1'
  ];
  const [admin, metro, places, rawZones, content] = await Promise.all(
    paths.map(async path => {
      const response = await fetcher(path);
      if (!response.ok) throw new Error(path);
      return response.json();
    })
  );
  validateAdminData(admin);
  validateMetroData(metro);
  validatePlacesData(places);
  return { admin, metro, places, zones: hydrateZones(rawZones), content };
}
