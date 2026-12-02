export const LAGUNA_BOUNDS_CONFIG = {
  minLat: 25.40,
  maxLat: 25.69,
  minLng: -103.66,
  maxLng: -103.24
};

export function isInsideLaguna(lat, lng) {
  return (
    lat >= LAGUNA_BOUNDS_CONFIG.minLat &&
    lat <= LAGUNA_BOUNDS_CONFIG.maxLat &&
    lng >= LAGUNA_BOUNDS_CONFIG.minLng &&
    lng <= LAGUNA_BOUNDS_CONFIG.maxLng
  );
}

const LAGUNA_BOUNDS = [
  [LAGUNA_BOUNDS_CONFIG.minLat, LAGUNA_BOUNDS_CONFIG.minLng],
  [LAGUNA_BOUNDS_CONFIG.maxLat, LAGUNA_BOUNDS_CONFIG.maxLng]
];

const CITY_VIEWS = {
  laguna: { center: [25.554, -103.475], zoom: 12 },
  torreon: { center: [25.543, -103.443], zoom: 13 },
  gomez: { center: [25.566, -103.495], zoom: 13 },
  lerdo: { center: [25.537, -103.523], zoom: 14 }
};

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class MapManager {
  constructor(containerId, { onRouteSelect }) {
    this.onRouteSelect = onRouteSelect;
    this.map = L.map(containerId, {
      zoomControl: true,
      maxBounds: LAGUNA_BOUNDS,
      maxBoundsViscosity: 1.0,
      minZoom: 11,
      maxZoom: 19
    }).setView(
      CITY_VIEWS.laguna.center,
      CITY_VIEWS.laguna.zoom
    );

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      minZoom: 11,
      maxZoom: 19
    }).addTo(this.map);

    // Máscara suave fuera de la Comarca Lagunera + borde visual de cobertura
    const worldRing = [
      [-85, -180],
      [85, -180],
      [85, 180],
      [-85, 180]
    ];
    const lagunaHole = [
      [LAGUNA_BOUNDS_CONFIG.minLat, LAGUNA_BOUNDS_CONFIG.minLng],
      [LAGUNA_BOUNDS_CONFIG.maxLat, LAGUNA_BOUNDS_CONFIG.minLng],
      [LAGUNA_BOUNDS_CONFIG.maxLat, LAGUNA_BOUNDS_CONFIG.maxLng],
      [LAGUNA_BOUNDS_CONFIG.minLat, LAGUNA_BOUNDS_CONFIG.maxLng]
    ];
    L.polygon([worldRing, lagunaHole], {
      stroke: false,
      fillColor: '#0f172a',
      fillOpacity: 0.16,
      interactive: false
    }).addTo(this.map);

    L.rectangle(LAGUNA_BOUNDS, {
      color: '#0f766e',
      weight: 2,
      dashArray: '6, 6',
      fill: false,
      opacity: 0.55,
      interactive: false
    }).addTo(this.map);

    this.routesLayer = L.layerGroup().addTo(this.map);
    this.liveBusesLayer = L.layerGroup().addTo(this.map);
    this.userGpsLayer = L.layerGroup().addTo(this.map);

    this.routeLayersById = new Map();
    this.userMarker = null;
    this.userAccuracyCircle = null;
  }

  focusCity(cityKey) {
    const view = CITY_VIEWS[cityKey] || CITY_VIEWS.laguna;
    this.map.flyTo(view.center, view.zoom, { duration: 0.7 });
  }

  renderRoutes(routes, selectedRouteId, hideRouteId = null) {
    this.routesLayer.clearLayers();
    this.routeLayersById.clear();

    for (const route of routes) {
      if (hideRouteId && route.id === hideRouteId) continue;
      if (!Array.isArray(route.points) || route.points.length < 2) continue;

      const isSelected = route.id === selectedRouteId;
      const dimOthers = selectedRouteId != null && !isSelected;
      const isCarpool = route.route_type === 'carpool';
      const lineColor = isCarpool ? '#6b7280' : (route.route_color || '#16a34a');

      const casing = L.polyline(route.points, {
        color: '#ffffff',
        weight: isSelected ? 10 : 7,
        opacity: dimOthers ? 0.35 : 0.9,
        lineJoin: 'round',
        lineCap: 'round'
      }).addTo(this.routesLayer);

      const line = L.polyline(route.points, {
        color: lineColor,
        weight: isSelected ? 6 : 4,
        opacity: dimOthers ? 0.35 : 0.95,
        dashArray: isCarpool ? '8, 6' : null,
        lineJoin: 'round',
        lineCap: 'round'
      }).addTo(this.routesLayer);

      const handleSelect = () => {
        if (this.onRouteSelect) this.onRouteSelect(route.id);
      };

      casing.on('click', handleSelect);
      line.on('click', handleSelect);
      const kindLabel = isCarpool ? '🚗 Aventón' : '🚌 Camión';
      line.bindTooltip(`${kindLabel} ${route.name} (${route.cities.join(', ')})`, { sticky: true });

      if (Array.isArray(route.stops) && route.stops.length > 0) {
        route.stops.forEach((stopPt, idx) => {
          const stopMarker = L.circleMarker(stopPt, {
            radius: isSelected ? 8 : 5.5,
            color: '#ffffff',
            weight: 2.5,
            fillColor: '#f59e0b',
            fillOpacity: dimOthers ? 0.35 : 1
          }).addTo(this.routesLayer);
          stopMarker.bindTooltip(`⭐ Parada ${idx + 1} — ${route.name}`);
          stopMarker.on('click', handleSelect);
        });
      }

      if (isSelected) {
        const startPt = route.points[0];
        const endPt = route.points[route.points.length - 1];
        L.circleMarker(startPt, {
          radius: 6,
          color: '#ffffff',
          weight: 2,
          fillColor: lineColor,
          fillOpacity: 1
        })
          .bindTooltip(`${route.name}: Inicio`)
          .addTo(this.routesLayer);

        L.circleMarker(endPt, {
          radius: 6,
          color: '#ffffff',
          weight: 2,
          fillColor: lineColor,
          fillOpacity: 1
        })
          .bindTooltip(`${route.name}: Fin`)
          .addTo(this.routesLayer);

        line.bringToFront();
      }

      this.routeLayersById.set(route.id, line);
    }
  }

  fitRoute(route) {
    if (!route || !Array.isArray(route.points) || route.points.length < 2) return;
    const bounds = L.latLngBounds(route.points);
    this.map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
  }

  renderLiveBuses(liveBuses, routesById) {
    this.liveBusesLayer.clearLayers();
    const now = Date.now();

    for (const bus of liveBuses) {
      const route = routesById.get(bus.routeId);
      if (!route) continue;

      const ageSec = Math.max(0, Math.round((now - bus.updatedAt) / 1000));
      const badgeHtml = `
        <div class="live-bus-badge" style="background:${escapeHtml(route.route_color)}">
          <span>🚌</span>
          <span>${escapeHtml(route.name)}</span>
        </div>
      `;

      const icon = L.divIcon({
        className: 'live-bus-marker',
        html: badgeHtml,
        iconSize: null,
        iconAnchor: [40, 14]
      });

      const marker = L.marker([bus.lat, bus.lng], { icon }).addTo(this.liveBusesLayer);
      marker.bindPopup(
        `<strong>${escapeHtml(route.name)}</strong><br/>` +
        `Camión: ${escapeHtml(route.bus_color_desc)}<br/>` +
        `<small>Ubicación compartida en vivo (hace ${ageSec}s)</small>`
      );
    }
  }

  updateUserLocation(lat, lng, accuracy, shouldCenter = false) {
    const latlng = [lat, lng];
    if (!this.userMarker) {
      const icon = L.divIcon({
        className: 'user-gps-marker',
        html: '<div class="user-gps-dot"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
      });
      this.userMarker = L.marker(latlng, { icon, zIndexOffset: 900 }).addTo(this.userGpsLayer);
      this.userMarker.bindTooltip('Tu ubicación actual');
    } else {
      this.userMarker.setLatLng(latlng);
    }

    const radius = Number.isFinite(accuracy) ? Math.min(accuracy, 400) : 30;
    if (!this.userAccuracyCircle) {
      this.userAccuracyCircle = L.circle(latlng, {
        radius,
        color: '#2563eb',
        weight: 1,
        fillColor: '#3b82f6',
        fillOpacity: 0.14
      }).addTo(this.userGpsLayer);
    } else {
      this.userAccuracyCircle.setLatLng(latlng);
      this.userAccuracyCircle.setRadius(radius);
    }

    if (shouldCenter) {
      this.map.flyTo(latlng, Math.max(this.map.getZoom(), 14), { duration: 0.6 });
    }
  }

  clearUserLocation() {
    this.userGpsLayer.clearLayers();
    this.userMarker = null;
    this.userAccuracyCircle = null;
  }
}
