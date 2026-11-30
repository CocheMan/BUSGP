import { isInsideLaguna, LAGUNA_BOUNDS_CONFIG } from './mapManager.js';

const PRESET_COLORS = [
  '#16a34a', '#e11d48', '#2563eb', '#d97706', '#9333ea',
  '#0891b2', '#db2777', '#65a30d', '#ea580c', '#1e293b'
];

export class AdminEditor {
  constructor(map, { onSaved, onCancel, onNotify }) {
    this.map = map;
    this.onSaved = onSaved;
    this.onCancel = onCancel;
    this.onNotify = onNotify;

    this.isOpen = false;
    this.drawingEnabled = true;
    this.editingRouteId = null;
    this.points = [];
    this.color = '#16a34a';

    this.editorLayer = L.layerGroup().addTo(this.map);
    this.previewCasing = null;
    this.previewLine = null;
    this.vertexMarkers = [];

    this.els = {
      panel: document.getElementById('adminEditorPanel'),
      searchPanel: document.getElementById('searchPanel'),
      adminDashboardPanel: document.getElementById('adminDashboardPanel'),
      banner: document.getElementById('mapDrawingBanner'),
      title: document.getElementById('editorTitle'),
      form: document.getElementById('routeEditorForm'),
      routeId: document.getElementById('editRouteId'),
      name: document.getElementById('formName'),
      colorPicker: document.getElementById('formRouteColor'),
      colorHex: document.getElementById('formRouteColorHex'),
      colorPresets: document.getElementById('colorPresets'),
      busColorDesc: document.getElementById('formBusColorDesc'),
      specs: document.getElementById('formSpecs'),
      costEst: document.getElementById('formCostEst'),
      costStu: document.getElementById('formCostStu'),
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
      this.points.push([lat, lng]);
      this.redraw();
    });

    this.els.toggleDrawBtn.addEventListener('click', () => {
      this.drawingEnabled = !this.drawingEnabled;
      this._updateDrawToggleUI();
    });

    this.els.undoBtn.addEventListener('click', () => {
      if (this.points.length === 0) return;
      this.points.pop();
      this.redraw();
    });

    this.els.reverseBtn.addEventListener('click', () => {
      if (this.points.length < 2) return;
      this.points.reverse();
      this.redraw();
      if (this.onNotify) this.onNotify('Sentido de la ruta invertido.');
    });

    this.els.clearBtn.addEventListener('click', () => {
      this.points = [];
      this.redraw();
    });

    this.els.cancelBtn.addEventListener('click', () => {
      this.close();
      if (this.onCancel) this.onCancel();
    });

    this.els.colorPicker.addEventListener('input', (e) => {
      this.setColor(e.target.value);
    });

    this.els.colorHex.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        this.setColor(val);
      }
    });

    this.els.form.addEventListener('submit', (e) => this._handleSubmit(e));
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

  open(route = null) {
    this.isOpen = true;
    this.drawingEnabled = true;
    this.els.errorBox.classList.add('hidden');
    this.els.searchPanel.classList.add('hidden');
    this.els.adminDashboardPanel.classList.add('hidden');
    this.els.panel.classList.remove('hidden');
    this.els.banner.classList.remove('hidden');

    const cityCheckboxes = this.els.form.querySelectorAll('input[name="cities"]');

    if (route) {
      this.editingRouteId = route.id;
      this.els.title.textContent = `Editar: ${route.name}`;
      this.els.routeId.value = String(route.id);
      this.els.name.value = route.name;
      this.els.busColorDesc.value = route.bus_color_desc;
      this.els.specs.value = route.specifications;
      this.els.costEst.value = route.cost_estimated;
      this.els.costStu.value = route.cost_student;
      this.els.costSen.value = route.cost_senior;
      this.points = Array.isArray(route.points) ? route.points.map((pt) => [...pt]) : [];
      for (const chk of cityCheckboxes) {
        chk.checked = route.cities.includes(chk.value);
      }
      this.setColor(route.route_color || '#16a34a');
      if (this.points.length >= 2) {
        this.map.fitBounds(L.latLngBounds(this.points), { padding: [50, 50], maxZoom: 15 });
      }
    } else {
      this.editingRouteId = null;
      this.els.title.textContent = 'Trazar Nueva Ruta';
      this.els.routeId.value = '';
      this.els.form.reset();
      this.els.costEst.value = '14';
      this.els.costStu.value = '7';
      this.els.costSen.value = 'N/A';
      for (const chk of cityCheckboxes) {
        chk.checked = false;
      }
      this.points = [];
      this.setColor('#16a34a');
    }

    this._updateDrawToggleUI();
    this.redraw();
  }

  close() {
    this.isOpen = false;
    this.editingRouteId = null;
    this.points = [];
    this.editorLayer.clearLayers();
    this.previewCasing = null;
    this.previewLine = null;
    this.vertexMarkers = [];
    this.map.getContainer().style.cursor = '';

    this.els.panel.classList.add('hidden');
    this.els.banner.classList.add('hidden');
  }

  redraw() {
    this.editorLayer.clearLayers();
    this.vertexMarkers = [];
    this.els.pointsCounter.textContent = `${this.points.length} ${this.points.length === 1 ? 'punto' : 'puntos'}`;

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
      route_color: this.color,
      bus_color_desc: this.els.busColorDesc.value.trim(),
      specifications: this.els.specs.value.trim(),
      cost_estimated: this.els.costEst.value.trim() || 'N/A',
      cost_student: this.els.costStu.value.trim() || 'N/A',
      cost_senior: this.els.costSen.value.trim() || 'N/A',
      points: this.points
    };

    this.els.saveBtn.disabled = true;
    this.els.saveBtn.textContent = 'Guardando...';

    try {
      const isEdit = Boolean(this.editingRouteId);
      const url = isEdit ? `/api/routes/${this.editingRouteId}` : '/api/routes';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          this.els.errorBox.textContent = 'Tu sesión expiró. Vuelve a iniciar sesión como Admin e inténtalo de nuevo (tus puntos siguen en el mapa).';
        } else {
          this.els.errorBox.textContent = data.error || 'Error al guardar la ruta.';
        }
        this.els.errorBox.classList.remove('hidden');
        return;
      }

      this.close();
      if (this.onNotify) {
        this.onNotify(isEdit ? 'Ruta actualizada en el mapa.' : 'Nueva ruta guardada en el mapa.', 'success');
      }
      if (this.onSaved) {
        this.onSaved(data.route);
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
