import { isInsideLaguna, LAGUNA_BOUNDS_CONFIG } from './mapManager.js';

const PRESET_COLORS = [
  '#16a34a', '#e11d48', '#2563eb', '#d97706', '#9333ea',
  '#0891b2', '#db2777', '#65a30d', '#ea580c', '#1e293b'
];

const CARPOOL_GRAY = '#6b7280';

export class AdminEditor {
  constructor(map, { onSaved, onCancel, onNotify }) {
    this.map = map;
    this.onSaved = onSaved;
    this.onCancel = onCancel;
    this.onNotify = onNotify;

    this.isOpen = false;
    this.mode = 'admin'; // 'admin' | 'carpool'
    this.drawTarget = 'route'; // 'route' | 'stop'
    this.drawingEnabled = true;
    this.editingRouteId = null;
    this.points = [];
    this.stops = [];
    this.color = '#16a34a';

    this.editorLayer = L.layerGroup().addTo(this.map);
    this.previewCasing = null;
    this.previewLine = null;
    this.vertexMarkers = [];
    this.stopMarkers = [];

    this.els = {
      panel: document.getElementById('adminEditorPanel'),
      searchPanel: document.getElementById('searchPanel'),
      adminDashboardPanel: document.getElementById('adminDashboardPanel'),
      profilePanel: document.getElementById('profilePanel'),
      banner: document.getElementById('mapDrawingBanner'),
      title: document.getElementById('editorTitle'),
      instructions: document.getElementById('editorInstructionsText'),
      carpoolDrawTargetBar: document.getElementById('carpoolDrawTargetBar'),
      drawTargetRouteBtn: document.getElementById('drawTargetRouteBtn'),
      drawTargetStopsBtn: document.getElementById('drawTargetStopsBtn'),
      stopsToolbarNote: document.getElementById('stopsToolbarNote'),
      stopsCounter: document.getElementById('stopsCounter'),
      form: document.getElementById('routeEditorForm'),
      routeId: document.getElementById('editRouteId'),
      nameLabel: document.getElementById('formNameLabel'),
      name: document.getElementById('formName'),
      editorColorGroup: document.getElementById('editorColorGroup'),
      carpoolFixedColorNote: document.getElementById('carpoolFixedColorNote'),
      colorPicker: document.getElementById('formRouteColor'),
      colorHex: document.getElementById('formRouteColorHex'),
      colorPresets: document.getElementById('colorPresets'),
      busDescLabel: document.getElementById('formBusDescLabel'),
      busColorDesc: document.getElementById('formBusColorDesc'),
      specsLabel: document.getElementById('formSpecsLabel'),
      specs: document.getElementById('formSpecs'),
      costEstLabel: document.getElementById('formCostEstLabel'),
      costEst: document.getElementById('formCostEst'),
      stuGroup: document.getElementById('formStuGroup'),
      costStu: document.getElementById('formCostStu'),
      senGroup: document.getElementById('formSenGroup'),
      costSen: document.getElementById('formCostSen'),
      pointsCounter: document.getElementById('pointsCounter'),
      toggleDrawBtn: document.getElementById('toggleDrawModeBtn'),
      undoBtn: document.getElementById('undoPointBtn'),
      reverseBtn: document.getElementById('reversePointsBtn'),
      clearBtn: document.getElementById('clearPointsBtn'),
      cancelBtn: document.getElementById('cancelEditorBtn'),
      saveBtn: document.getElementById('saveRouteBtn'),
      errorBox: document.getElementById('editorFormError')
    };

    this._bindEvents();
    this._renderColorPresets();
  }

  _bindEvents() {
    this.map.on('click', (e) => {
      if (!this.isOpen || !this.drawingEnabled) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      if (!isInsideLaguna(lat, lng)) {
        if (this.onNotify) {
          this.onNotify('Solo puedes trazar puntos dentro de la Comarca Lagunera (Lerdo, Gómez Palacio y Torreón).', 'error');
        }
        return;
      }

      if (this.mode === 'carpool' && this.drawTarget === 'stop') {
        this.stops.push([lat, lng]);
      } else {
        this.points.push([lat, lng]);
      }
      this.redraw();
    });

    this.els.drawTargetRouteBtn.addEventListener('click', () => this._setDrawTarget('route'));
    this.els.drawTargetStopsBtn.addEventListener('click', () => this._setDrawTarget('stop'));

    this.els.toggleDrawBtn.addEventListener('click', () => {
      this.drawingEnabled = !this.drawingEnabled;
      this._updateDrawToggleUI();
    });

    this.els.undoBtn.addEventListener('click', () => {
      if (this.mode === 'carpool' && this.drawTarget === 'stop') {
        if (this.stops.length === 0) return;
        this.stops.pop();
      } else {
        if (this.points.length === 0) return;
        this.points.pop();
      }
      this.redraw();
    });

    this.els.reverseBtn.addEventListener('click', () => {
      if (this.points.length < 2) return;
      this.points.reverse();
      this.redraw();
      if (this.onNotify) this.onNotify('Sentido de la ruta invertido.');
    });

    this.els.clearBtn.addEventListener('click', () => {
      if (this.mode === 'carpool' && this.drawTarget === 'stop') {
        this.stops = [];
      } else {
        this.points = [];
      }
      this.redraw();
    });

    this.els.cancelBtn.addEventListener('click', () => {
      const prevMode = this.mode;
      this.close();
      if (this.onCancel) this.onCancel(prevMode);
    });

    this.els.colorPicker.addEventListener('input', (e) => {
      if (this.mode === 'carpool') return;
      this.setColor(e.target.value);
    });

    this.els.colorHex.addEventListener('input', (e) => {
      if (this.mode === 'carpool') return;
      const val = e.target.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        this.setColor(val);
      }
    });

    this.els.form.addEventListener('submit', (e) => this._handleSubmit(e));
  }

  _setDrawTarget(target) {
    this.drawTarget = target;
    const isRoute = target === 'route';
    this.els.drawTargetRouteBtn.classList.toggle('active', isRoute);
    this.els.drawTargetStopsBtn.classList.toggle('active', !isRoute);
    this._updateBannerText();
  }

  _updateBannerText() {
    if (this.mode === 'carpool') {
      this.els.banner.innerHTML = this.drawTarget === 'stop'
        ? '<span>Modo Paradas Doradas ⭐: haz clic en el mapa donde recogerás pasajeros · clic en una parada para borrarla</span>'
        : '<span>Modo Recorrido Gris: haz clic en el mapa para trazar tu ruta · cambia arriba a "Puntos dorados" para marcar paradas</span>';
    } else {
      this.els.banner.innerHTML = '<span>Modo trazado Admin: haz clic en el mapa para agregar puntos unidos · clic en un punto para borrarlo</span>';
    }
  }

  _renderColorPresets() {
    this.els.colorPresets.innerHTML = '';
    for (const hex of PRESET_COLORS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-preset-btn';
      btn.style.backgroundColor = hex;
      btn.title = `Usar color ${hex}`;
      btn.addEventListener('click', () => this.setColor(hex));
      this.els.colorPresets.appendChild(btn);
    }
  }

  setColor(hex) {
    this.color = hex.toLowerCase();
    this.els.colorPicker.value = this.color;
    this.els.colorHex.value = this.color;
    this.redraw();
  }

  _updateDrawToggleUI() {
    if (this.drawingEnabled) {
      this.els.toggleDrawBtn.textContent = 'Trazando (ON)';
      this.els.toggleDrawBtn.classList.add('active-tool');
      this.map.getContainer().style.cursor = 'crosshair';
    } else {
      this.els.toggleDrawBtn.textContent = 'Trazando (OFF)';
      this.els.toggleDrawBtn.classList.remove('active-tool');
      this.map.getContainer().style.cursor = '';
    }
  }

  open(route = null, mode = 'admin') {
    this.isOpen = true;
    this.mode = mode;
    this.drawingEnabled = true;
    this.drawTarget = 'route';
    this.els.errorBox.classList.add('hidden');
    this.els.searchPanel.classList.add('hidden');
    this.els.adminDashboardPanel.classList.add('hidden');
    if (this.els.profilePanel) this.els.profilePanel.classList.add('hidden');
    this.els.panel.classList.remove('hidden');
    this.els.banner.classList.remove('hidden');

    const isCarpool = mode === 'carpool';
    this.els.carpoolDrawTargetBar.classList.toggle('hidden', !isCarpool);
    this.els.stopsToolbarNote.classList.toggle('hidden', !isCarpool);
    this.els.editorColorGroup.classList.toggle('hidden', isCarpool);
    this.els.carpoolFixedColorNote.classList.toggle('hidden', !isCarpool);
    this.els.stuGroup.classList.toggle('hidden', isCarpool);
    this.els.senGroup.classList.toggle('hidden', isCarpool);

    if (isCarpool) {
      this.els.nameLabel.textContent = 'Nombre de tu ruta / destino *';
      this.els.name.placeholder = 'Ej. UPGOP → Torreón Centro';
      this.els.busDescLabel.textContent = 'Descripción de tu carro *';
      this.els.busColorDesc.placeholder = 'Ej. Nissan Versa blanco 2020';
      this.els.specsLabel.textContent = 'Horarios / detalles de salida';
      this.els.specs.placeholder = 'Ej. Salgo 7:15 AM de Lerdo rumbo a UPGOP';
      this.els.costEstLabel.textContent = 'Precio ($)';
      this.els.instructions.innerHTML = '<strong>Tu ruta asociada:</strong> Primero traza tu recorrido (<strong>línea gris</strong>) y luego cambia a <strong>Puntos dorados ⭐</strong> para marcar dónde te paras.';
      this._setDrawTarget('route');
    } else {
      this.els.nameLabel.textContent = 'Nombre del camión / ruta *';
      this.els.name.placeholder = 'Ej. NÚCLEO';
      this.els.busDescLabel.textContent = 'Color del camión (físico) *';
      this.els.busColorDesc.placeholder = 'Ej. Verde con acabados plata';
      this.els.specsLabel.textContent = 'Especificaciones';
      this.els.specs.placeholder = 'Ej. Cruza las 3 ciudades';
      this.els.costEstLabel.textContent = 'Costo est. ($)';
      this.els.instructions.innerHTML = '<strong>Trazado por puntos:</strong> Haz clic en el mapa para ir colocando puntos unidos automáticamente. Arrastra un punto para ajustarlo o haz clic sobre él para eliminarlo.';
    }

    const cityCheckboxes = this.els.form.querySelectorAll('input[name="cities"]');

    if (route) {
      this.editingRouteId = route.id;
      this.els.title.textContent = isCarpool ? 'Editar Mi Ruta (Auto)' : `Editar: ${route.name}`;
      this.els.routeId.value = String(route.id);
      this.els.name.value = route.name;
      this.els.busColorDesc.value = route.bus_color_desc;
      this.els.specs.value = route.specifications;
      this.els.costEst.value = route.cost_estimated;
      this.els.costStu.value = route.cost_student;
      this.els.costSen.value = route.cost_senior;
      this.points = Array.isArray(route.points) ? route.points.map((pt) => [...pt]) : [];
      this.stops = Array.isArray(route.stops) ? route.stops.map((pt) => [...pt]) : [];
      for (const chk of cityCheckboxes) {
        chk.checked = route.cities.includes(chk.value);
      }
      this.setColor(isCarpool ? CARPOOL_GRAY : (route.route_color || '#16a34a'));
      if (this.points.length >= 2) {
        this.map.fitBounds(L.latLngBounds(this.points), { padding: [50, 50], maxZoom: 15 });
      }
    } else {
      this.editingRouteId = null;
      this.els.title.textContent = isCarpool ? 'Trazar Mi Ruta (Auto)' : 'Trazar Nueva Ruta';
      this.els.routeId.value = '';
      this.els.form.reset();
      this.els.costEst.value = isCarpool ? '25' : '14';
      this.els.costStu.value = '7';
      this.els.costSen.value = 'N/A';
      for (const chk of cityCheckboxes) {
        chk.checked = false;
      }
      this.points = [];
      this.stops = [];
      this.setColor(isCarpool ? CARPOOL_GRAY : '#16a34a');
    }

    this._updateBannerText();
    this._updateDrawToggleUI();
    this.redraw();
  }

  close() {
    this.isOpen = false;
    this.editingRouteId = null;
    this.points = [];
    this.stops = [];
    this.editorLayer.clearLayers();
    this.previewCasing = null;
    this.previewLine = null;
    this.vertexMarkers = [];
    this.stopMarkers = [];
    this.map.getContainer().style.cursor = '';

    this.els.panel.classList.add('hidden');
    this.els.banner.classList.add('hidden');
  }

  redraw() {
    this.editorLayer.clearLayers();
    this.vertexMarkers = [];
    this.stopMarkers = [];
    this.els.pointsCounter.textContent = `${this.points.length} ${this.points.length === 1 ? 'punto' : 'puntos'}`;
    if (this.els.stopsCounter) {
      this.els.stopsCounter.textContent = `${this.stops.length} ${this.stops.length === 1 ? 'parada' : 'paradas'}`;
    }

    if (this.points.length >= 2) {
      this.previewCasing = L.polyline(this.points, {
        color: '#ffffff',
        weight: 9,
        opacity: 0.95,
        lineJoin: 'round',
        lineCap: 'round'
      }).addTo(this.editorLayer);

      this.previewLine = L.polyline(this.points, {
        color: this.color,
        weight: 5,
        opacity: 1,
        dashArray: this.mode === 'carpool' ? '8, 6' : null,
        lineJoin: 'round',
        lineCap: 'round'
      }).addTo(this.editorLayer);
    } else {
      this.previewCasing = null;
      this.previewLine = null;
    }

    this.points.forEach((pt, idx) => {
      const icon = L.divIcon({
        className: 'editor-vertex-icon',
        html: `<div class="editor-vertex-dot" style="background:${this.color}"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7]
      });

      const marker = L.marker(pt, { icon, draggable: true }).addTo(this.editorLayer);
      marker.bindTooltip(`Punto ${idx + 1} (arrastra para mover · clic para borrar)`);

      marker.on('drag', (ev) => {
        const raw = ev.target.getLatLng();
        const clampedLat = Math.min(LAGUNA_BOUNDS_CONFIG.maxLat, Math.max(LAGUNA_BOUNDS_CONFIG.minLat, raw.lat));
        const clampedLng = Math.min(LAGUNA_BOUNDS_CONFIG.maxLng, Math.max(LAGUNA_BOUNDS_CONFIG.minLng, raw.lng));
        if (clampedLat !== raw.lat || clampedLng !== raw.lng) {
          ev.target.setLatLng([clampedLat, clampedLng]);
        }
        this.points[idx] = [Number(clampedLat.toFixed(6)), Number(clampedLng.toFixed(6))];
        if (this.previewCasing && this.previewLine) {
          this.previewCasing.setLatLngs(this.points);
          this.previewLine.setLatLngs(this.points);
        }
      });

      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        this.points.splice(idx, 1);
        this.redraw();
      });

      this.vertexMarkers.push(marker);
    });

    this.stops.forEach((pt, idx) => {
      const icon = L.divIcon({
        className: 'editor-vertex-icon',
        html: '<div class="editor-stop-dot"></div>',
        iconSize: [16, 16],
        iconAnchor: [8, 8]
      });

      const marker = L.marker(pt, { icon, draggable: true, zIndexOffset: 600 }).addTo(this.editorLayer);
      marker.bindTooltip(`⭐ Parada dorada ${idx + 1} (arrastra para mover · clic para borrar)`);

      marker.on('drag', (ev) => {
        const raw = ev.target.getLatLng();
        const clampedLat = Math.min(LAGUNA_BOUNDS_CONFIG.maxLat, Math.max(LAGUNA_BOUNDS_CONFIG.minLat, raw.lat));
        const clampedLng = Math.min(LAGUNA_BOUNDS_CONFIG.maxLng, Math.max(LAGUNA_BOUNDS_CONFIG.minLng, raw.lng));
        if (clampedLat !== raw.lat || clampedLng !== raw.lng) {
          ev.target.setLatLng([clampedLat, clampedLng]);
        }
        this.stops[idx] = [Number(clampedLat.toFixed(6)), Number(clampedLng.toFixed(6))];
      });

      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        this.stops.splice(idx, 1);
        this.redraw();
      });

      this.stopMarkers.push(marker);
    });
  }

  async _handleSubmit(e) {
    e.preventDefault();
    this.els.errorBox.classList.add('hidden');

    const cities = Array.from(
      this.els.form.querySelectorAll('input[name="cities"]:checked')
    ).map((el) => el.value);

    const payload = {
      name: this.els.name.value.trim(),
      cities,
      route_color: this.mode === 'carpool' ? CARPOOL_GRAY : this.color,
      bus_color_desc: this.els.busColorDesc.value.trim(),
      specifications: this.els.specs.value.trim(),
      cost_estimated: this.els.costEst.value.trim() || 'N/A',
      cost_student: this.els.costStu.value.trim() || 'N/A',
      cost_senior: this.els.costSen.value.trim() || 'N/A',
      points: this.points,
      stops: this.stops
    };

    this.els.saveBtn.disabled = true;
    this.els.saveBtn.textContent = 'Guardando...';

    try {
      let url;
      let method;
      if (this.mode === 'carpool') {
        url = '/api/my-route';
        method = this.editingRouteId ? 'PUT' : 'POST';
      } else {
        const isEdit = Boolean(this.editingRouteId);
        url = isEdit ? `/api/routes/${this.editingRouteId}` : '/api/routes';
        method = isEdit ? 'PUT' : 'POST';
      }

      const res = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          this.els.errorBox.textContent = 'Tu sesión expiró. Vuelve a iniciar sesión e inténtalo de nuevo (tus puntos siguen en el mapa).';
        } else {
          this.els.errorBox.textContent = data.error || 'Error al guardar la ruta.';
        }
        this.els.errorBox.classList.remove('hidden');
        return;
      }

      const savedMode = this.mode;
      this.close();
      if (this.onNotify) {
        this.onNotify(
          savedMode === 'carpool'
            ? 'Tu ruta asociada (línea gris + paradas doradas) quedó publicada.'
            : (this.editingRouteId ? 'Ruta actualizada en el mapa.' : 'Nueva ruta guardada en el mapa.'),
          'success'
        );
      }
      if (this.onSaved) {
        this.onSaved(data.route, savedMode);
      }
    } catch {
      this.els.errorBox.textContent = 'Error de conexión con el servidor.';
      this.els.errorBox.classList.remove('hidden');
    } finally {
      this.els.saveBtn.disabled = false;
      this.els.saveBtn.textContent = 'Guardar ruta en mapa';
    }
  }
}
