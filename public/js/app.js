import { MapManager } from './mapManager.js';
import { AdminEditor } from './adminEditor.js';

const state = {
  routes: [],
  filteredRoutes: [],
  selectedRouteId: null,
  searchQuery: '',
  adminSearchQuery: '',
  cityFilter: 'todas',
  user: null,
  admin: null,
  sidebarMode: 'public', // 'public' | 'adminDashboard' | 'editor'
  pendingDelete: null, // { type: 'single', route } | { type: 'all' }
  liveBuses: [],
  gpsEnabled: false,
  watchId: null,
  lastCoords: null,
  sharingRouteId: '',
  ws: null,
  wsReconnectTimer: null
};

const els = {
  sidebar: document.getElementById('sidebar'),
  mobileDrawerBtn: document.getElementById('mobileSidebarToggle'),
  cityFocusBtns: document.querySelectorAll('[data-focus-city]'),
  gpsToggle: document.getElementById('gpsToggle'),
  gpsControlPill: document.getElementById('gpsControlPill'),
  gpsStatusLabel: document.getElementById('gpsStatusLabel'),
  liveSharePanel: document.getElementById('liveSharePanel'),
  gpsAccuracyText: document.getElementById('gpsAccuracyText'),
  centerOnMeBtn: document.getElementById('centerOnMeBtn'),
  shareBusSelect: document.getElementById('shareBusSelect'),
  searchPanel: document.getElementById('searchPanel'),
  searchInput: document.getElementById('routeSearchInput'),
  cityFilterBtns: document.querySelectorAll('[data-city]'),
  routesCountText: document.getElementById('routesCountText'),
  liveBusesCountBadge: document.getElementById('liveBusesCountBadge'),
  routesList: document.getElementById('routesList'),
  detailCard: document.getElementById('routeDetailCard'),
  detailColorSwatch: document.getElementById('detailColorSwatch'),
  detailName: document.getElementById('detailName'),
  detailCities: document.getElementById('detailCities'),
  detailLiveBanner: document.getElementById('detailLiveBanner'),
  detailLiveText: document.getElementById('detailLiveText'),
  detailBusSummary: document.getElementById('detailBusSummary'),
  detailBusColor: document.getElementById('detailBusColor'),
  detailSpecs: document.getElementById('detailSpecs'),
  detailCostEst: document.getElementById('detailCostEst'),
  detailCostStu: document.getElementById('detailCostStu'),
  detailCostSen: document.getElementById('detailCostSen'),
  detailAdminActions: document.getElementById('detailAdminActions'),
  quickColorInput: document.getElementById('quickColorInput'),
  editRouteBtn: document.getElementById('editRouteBtn'),
  deleteRouteBtn: document.getElementById('deleteRouteBtn'),
  closeDetailBtn: document.getElementById('closeDetailBtn'),
  adminGuestActions: document.getElementById('adminGuestActions'),
  userLoggedActions: document.getElementById('userLoggedActions'),
  userNameBadge: document.getElementById('userNameBadge'),
  userChangePassBtn: document.getElementById('userChangePassBtn'),
  userLogoutBtn: document.getElementById('userLogoutBtn'),
  adminLoggedActions: document.getElementById('adminLoggedActions'),
  toggleAdminPanelBtn: document.getElementById('toggleAdminPanelBtn'),
  adminUserBadge: document.getElementById('adminUserBadge'),
  openLoginBtn: document.getElementById('openLoginBtn'),
  newRouteBtn: document.getElementById('newRouteBtn'),
  logoutBtn: document.getElementById('logoutBtn'),
  adminDashboardPanel: document.getElementById('adminDashboardPanel'),
  dashNewRouteBtn: document.getElementById('dashNewRouteBtn'),
  backToPublicBtn: document.getElementById('backToPublicBtn'),
  changePassBtn: document.getElementById('changePassBtn'),
  adminSearchInput: document.getElementById('adminSearchInput'),
  adminRoutesCount: document.getElementById('adminRoutesCount'),
  clearAllRoutesBtn: document.getElementById('clearAllRoutesBtn'),
  adminRoutesList: document.getElementById('adminRoutesList'),
  loginModal: document.getElementById('loginModal'),
  closeLoginModalBtn: document.getElementById('closeLoginModalBtn'),
  authTabLogin: document.getElementById('authTabLogin'),
  authTabRegister: document.getElementById('authTabRegister'),
  authModalSubtitle: document.getElementById('authModalSubtitle'),
  loginForm: document.getElementById('loginForm'),
  loginIdentifier: document.getElementById('loginIdentifier'),
  loginPassword: document.getElementById('loginPassword'),
  toggleLoginPassBtn: document.getElementById('toggleLoginPassBtn'),
  loginError: document.getElementById('loginError'),
  registerForm: document.getElementById('registerForm'),
  regUsername: document.getElementById('regUsername'),
  regEmail: document.getElementById('regEmail'),
  regDisplayName: document.getElementById('regDisplayName'),
  regPassword: document.getElementById('regPassword'),
  registerError: document.getElementById('registerError'),
  passwordModal: document.getElementById('passwordModal'),
  closePassModalBtn: document.getElementById('closePassModalBtn'),
  changePassForm: document.getElementById('changePassForm'),
  currentPassInput: document.getElementById('currentPassInput'),
  newPassInput: document.getElementById('newPassInput'),
  passFormMsg: document.getElementById('passFormMsg'),
  confirmDeleteModal: document.getElementById('confirmDeleteModal'),
  closeDeleteModalBtn: document.getElementById('closeDeleteModalBtn'),
  cancelDeleteBtn: document.getElementById('cancelDeleteBtn'),
  confirmDeleteBtn: document.getElementById('confirmDeleteBtn'),
  confirmDeleteMessage: document.getElementById('confirmDeleteMessage'),
  gpsBetaModal: document.getElementById('gpsBetaModal'),
  closeGpsBetaBtn: document.getElementById('closeGpsBetaBtn'),
  cancelGpsBetaBtn: document.getElementById('cancelGpsBetaBtn'),
  acceptGpsBetaBtn: document.getElementById('acceptGpsBetaBtn'),
  toastContainer: document.getElementById('toastContainer')
};

function showToast(message, type = 'info') {
  const div = document.createElement('div');
  div.className = `toast ${type}`;
  div.textContent = message;
  els.toastContainer.appendChild(div);
  setTimeout(() => div.remove(), 3800);
}

function formatMoney(value) {
  const str = String(value ?? '').trim();
  if (!str || str.toUpperCase() === 'N/A') return 'N/A';
  if (str.startsWith('$')) return str;
  return `$${str}`;
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const mapManager = new MapManager('map', {
  onRouteSelect: (routeId) => {
    selectRoute(routeId, true);
  }
});

const adminEditor = new AdminEditor(mapManager.map, {
  onSaved: (savedRoute) => {
    const idx = state.routes.findIndex((r) => r.id === savedRoute.id);
    if (idx >= 0) {
      state.routes[idx] = savedRoute;
    } else {
      state.routes.push(savedRoute);
    }
    state.selectedRouteId = savedRoute.id;
    setSidebarMode(state.admin ? 'adminDashboard' : 'public');
    refreshAllUI();
    mapManager.fitRoute(savedRoute);
  },
  onCancel: () => {
    setSidebarMode(state.admin ? 'adminDashboard' : 'public');
    refreshMap();
  },
  onNotify: showToast
});

function setSidebarMode(mode) {
  state.sidebarMode = mode;
  if (mode !== 'editor' && adminEditor.isOpen) {
    adminEditor.close();
  }

  els.searchPanel.classList.toggle('hidden', mode !== 'public');
  els.adminDashboardPanel.classList.toggle('hidden', mode !== 'adminDashboard');
  els.toggleAdminPanelBtn.classList.toggle('is-active', mode === 'adminDashboard');
  els.toggleAdminPanelBtn.textContent = mode === 'adminDashboard' ? 'Vista Pasajero' : 'Panel Admin';
}

function getRoutesById() {
  const map = new Map();
  for (const r of state.routes) {
    map.set(r.id, r);
  }
  return map;
}

function matchesQuery(route, query) {
  const q = normalizeText(query.trim());
  const terms = q ? q.split(/[\s,]+/).filter(Boolean) : [];
  if (terms.length === 0) return true;
  const haystack = normalizeText([
    route.name,
    route.cities.join(' '),
    route.bus_color_desc,
    route.specifications
  ].join(' '));
  return terms.every((t) => haystack.includes(t));
}

function applyFilters() {
  const cityFilter = normalizeText(state.cityFilter);

  state.filteredRoutes = state.routes.filter((route) => {
    if (cityFilter && cityFilter !== 'todas') {
      const matchesCity = route.cities.some((c) => normalizeText(c).includes(cityFilter));
      if (!matchesCity) return false;
    }
    return matchesQuery(route, state.searchQuery);
  });
}

function renderRoutesList() {
  applyFilters();
  const routes = state.filteredRoutes;
  els.routesCountText.textContent = `${routes.length} ${routes.length === 1 ? 'ruta' : 'rutas'}`;
  els.routesList.innerHTML = '';

  if (routes.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = state.routes.length === 0
      ? 'Aún no hay rutas trazadas.'
      : 'No se encontraron rutas con esa búsqueda.';
    els.routesList.appendChild(empty);
    return;
  }

  for (const route of routes) {
    const liveCount = state.liveBuses.filter((b) => b.routeId === route.id).length;

    const card = document.createElement('div');
    card.className = `route-card ${route.id === state.selectedRouteId ? 'selected' : ''}`;
    card.setAttribute('role', 'listitem');
    card.addEventListener('click', () => selectRoute(route.id, true));

    const top = document.createElement('div');
    top.className = 'route-card-top';

    const title = document.createElement('div');
    title.className = 'route-card-title';
    const swatch = document.createElement('span');
    swatch.className = 'color-swatch';
    swatch.style.backgroundColor = route.route_color;
    const nameSpan = document.createElement('span');
    nameSpan.textContent = route.name;
    title.append(swatch, nameSpan);

    const fareChip = document.createElement('span');
    fareChip.className = 'route-fare-chip';
    fareChip.textContent = formatMoney(route.cost_estimated);

    top.append(title, fareChip);

    const meta = document.createElement('div');
    meta.className = 'route-card-meta';
    const citiesText = document.createElement('span');
    citiesText.textContent = route.cities.join(', ');
    meta.appendChild(citiesText);

    if (liveCount > 0) {
      const livePill = document.createElement('span');
      livePill.className = 'route-live-chip';
      livePill.textContent = `${liveCount} en vivo`;
      meta.appendChild(livePill);
    }

    card.append(top, meta);
    els.routesList.appendChild(card);
  }
}

function renderAdminRoutesList() {
  if (!state.admin) return;
  const list = state.routes.filter((r) => matchesQuery(r, state.adminSearchQuery));
  els.adminRoutesCount.textContent = `${list.length} ${list.length === 1 ? 'ruta' : 'rutas'} registradas`;
  els.clearAllRoutesBtn.disabled = state.routes.length === 0;
  els.adminRoutesList.innerHTML = '';

  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = state.routes.length === 0
      ? 'No hay rutas en el mapa. Usa "+ Trazar nueva ruta con puntos" para crear una.'
      : 'Ninguna ruta coincide con el filtro.';
    els.adminRoutesList.appendChild(empty);
    return;
  }

  for (const route of list) {
    const row = document.createElement('div');
    row.className = 'admin-route-row';
    row.setAttribute('role', 'listitem');

    const top = document.createElement('div');
    top.className = 'admin-route-top';

    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.className = 'admin-inline-color';
    colorInput.value = route.route_color || '#16a34a';
    colorInput.title = 'Cambiar color de la ruta';
    colorInput.setAttribute('aria-label', `Cambiar color de ${route.name}`);
    colorInput.addEventListener('change', () => updateRouteColor(route.id, colorInput.value));

    const info = document.createElement('div');
    info.className = 'admin-route-info';
    const title = document.createElement('strong');
    title.textContent = route.name;
    const sub = document.createElement('span');
    const ptsCount = Array.isArray(route.points) ? route.points.length : 0;
    sub.textContent = `${route.cities.join(', ')} · ${ptsCount} puntos · ${formatMoney(route.cost_estimated)}`;
    info.append(title, sub);

    top.append(colorInput, info);

    const actions = document.createElement('div');
    actions.className = 'admin-route-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-primary btn-xs btn-edit-main';
    editBtn.textContent = 'Editar / Trazar';
    editBtn.addEventListener('click', () => openRouteEditor(route));

    const focusBtn = document.createElement('button');
    focusBtn.type = 'button';
    focusBtn.className = 'btn btn-outline btn-xs';
    focusBtn.textContent = 'Ver';
    focusBtn.addEventListener('click', () => {
      state.selectedRouteId = route.id;
      refreshMap();
      mapManager.fitRoute(route);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger btn-xs';
    delBtn.textContent = 'Eliminar';
    delBtn.addEventListener('click', () => openDeleteConfirm({ type: 'single', route }));

    actions.append(editBtn, focusBtn, delBtn);
    row.append(top, actions);
    els.adminRoutesList.appendChild(row);
  }
}

function renderRouteDetail() {
  const route = state.routes.find((r) => r.id === state.selectedRouteId);
  if (!route) {
    els.detailCard.classList.add('hidden');
    return;
  }

  els.detailCard.classList.remove('hidden');
  els.detailColorSwatch.style.backgroundColor = route.route_color;
  els.detailName.textContent = route.name;
  els.detailCities.textContent = route.cities.join(' · ');

  const liveCount = state.liveBuses.filter((b) => b.routeId === route.id).length;
  if (liveCount > 0) {
    els.detailLiveBanner.classList.remove('hidden');
    els.detailLiveText.textContent = `${liveCount} ${liveCount === 1 ? 'unidad compartiendo' : 'unidades compartiendo'} ubicación en tiempo real`;
  } else {
    els.detailLiveBanner.classList.add('hidden');
  }

  els.detailBusSummary.textContent = `${route.name} — ${route.cities.join(', ')}`;
  els.detailBusColor.textContent = route.bus_color_desc;
  els.detailSpecs.textContent = route.specifications;
  els.detailCostEst.textContent = formatMoney(route.cost_estimated);
  els.detailCostStu.textContent = formatMoney(route.cost_student);
  els.detailCostSen.textContent = formatMoney(route.cost_senior);

  if (state.admin) {
    els.detailAdminActions.classList.remove('hidden');
    els.quickColorInput.value = route.route_color;
  } else {
    els.detailAdminActions.classList.add('hidden');
  }
}

function renderShareBusOptions() {
  const currentVal = els.shareBusSelect.value;
  els.shareBusSelect.innerHTML = '<option value="">Solo ver mi ubicación (no compartir camión)</option>';
  for (const route of state.routes) {
    const opt = document.createElement('option');
    opt.value = String(route.id);
    opt.textContent = `${route.name} (${route.cities.join(', ')})`;
    els.shareBusSelect.appendChild(opt);
  }
  if (currentVal && state.routes.some((r) => String(r.id) === currentVal)) {
    els.shareBusSelect.value = currentVal;
  } else {
    els.shareBusSelect.value = '';
    state.sharingRouteId = '';
  }
}

function renderLiveCountBadge() {
  const count = state.liveBuses.length;
  els.liveBusesCountBadge.textContent = `${count} ${count === 1 ? 'camión en vivo' : 'camiones en vivo'}`;
}

function refreshMap() {
  const hideRouteId = adminEditor.isOpen ? adminEditor.editingRouteId : null;
  const routesToShow = state.sidebarMode === 'public' && (state.filteredRoutes.length > 0 || state.searchQuery || state.cityFilter !== 'todas')
    ? state.filteredRoutes
    : state.routes;

  mapManager.renderRoutes(routesToShow, state.selectedRouteId, hideRouteId);
  mapManager.renderLiveBuses(state.liveBuses, getRoutesById());
}

function refreshAllUI() {
  renderRoutesList();
  renderAdminRoutesList();
  renderRouteDetail();
  renderShareBusOptions();
  renderLiveCountBadge();
  refreshMap();
}

function setMobileDrawerCollapsed(collapsed) {
  els.sidebar.classList.toggle('mobile-collapsed', collapsed);
  els.mobileDrawerBtn.textContent = collapsed ? '▲ Ver rutas y buscador' : '▼ Ocultar rutas';
  setTimeout(() => mapManager.map.invalidateSize(), 230);
}

function selectRoute(routeId, fit = false) {
  state.selectedRouteId = routeId;
  renderRoutesList();
  renderRouteDetail();
  refreshMap();

  if (window.innerWidth <= 920) {
    setMobileDrawerCollapsed(false);
    setTimeout(() => {
      els.detailCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 80);
  }

  const route = state.routes.find((r) => r.id === routeId);
  if (route && fit) {
    setTimeout(() => mapManager.fitRoute(route), 240);
  }
}

function updateAdminUI(openDashboard = false) {
  if (state.admin) {
    els.adminGuestActions.classList.add('hidden');
    els.userLoggedActions.classList.add('hidden');
    els.adminLoggedActions.classList.remove('hidden');
    els.adminUserBadge.textContent = `Admin: ${state.admin.username}`;
    if (openDashboard) {
      setSidebarMode('adminDashboard');
      setMobileDrawerCollapsed(false);
    } else {
      setSidebarMode(state.sidebarMode);
    }
    renderAdminRoutesList();
  } else if (state.user) {
    els.adminGuestActions.classList.add('hidden');
    els.adminLoggedActions.classList.add('hidden');
    els.userLoggedActions.classList.remove('hidden');
    els.userNameBadge.textContent = state.user.display_name || state.user.username;
    setSidebarMode('public');
  } else {
    els.adminGuestActions.classList.remove('hidden');
    els.userLoggedActions.classList.add('hidden');
    els.adminLoggedActions.classList.add('hidden');
    setSidebarMode('public');
  }
  renderRouteDetail();
}

function openRouteEditor(route = null) {
  if (!state.admin) return;
  setMobileDrawerCollapsed(false);
  setSidebarMode('editor');
  adminEditor.open(route);
  refreshMap();
}

async function updateRouteColor(routeId, newColor) {
  try {
    const res = await fetch(`/api/routes/${routeId}/color`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ route_color: newColor })
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'No se pudo cambiar el color.', 'error');
      return;
    }
    const idx = state.routes.findIndex((r) => r.id === data.route.id);
    if (idx >= 0) state.routes[idx] = data.route;
    refreshAllUI();
    showToast(`Color de ${data.route.name} actualizado.`, 'success');
  } catch {
    showToast('Error al actualizar color.', 'error');
  }
}

function openDeleteConfirm(target) {
  state.pendingDelete = target;
  if (target.type === 'all') {
    els.confirmDeleteMessage.textContent = `¿Seguro que quieres eliminar TODAS las ${state.routes.length} rutas registradas del mapa? Esta acción no se puede deshacer.`;
  } else {
    els.confirmDeleteMessage.textContent = `¿Seguro que quieres eliminar la ruta "${target.route.name}"? Esta acción la quitará del mapa para todos los usuarios.`;
  }
  els.confirmDeleteModal.classList.remove('hidden');
}

function closeDeleteConfirm() {
  state.pendingDelete = null;
  els.confirmDeleteModal.classList.add('hidden');
}

async function executePendingDelete() {
  if (!state.admin || !state.pendingDelete) return;
  const target = state.pendingDelete;
  els.confirmDeleteBtn.disabled = true;

  try {
    if (target.type === 'all') {
      const res = await fetch('/api/routes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true })
      });
      if (!res.ok) {
        showToast('No se pudieron eliminar las rutas.', 'error');
        return;
      }
      state.routes = [];
      state.selectedRouteId = null;
      refreshAllUI();
      showToast('Todas las rutas fueron eliminadas.', 'success');
    } else {
      const route = target.route;
      const res = await fetch(`/api/routes/${route.id}`, { method: 'DELETE' });
      if (!res.ok) {
        showToast('No se pudo eliminar la ruta.', 'error');
        return;
      }
      state.routes = state.routes.filter((r) => r.id !== route.id);
      if (state.selectedRouteId === route.id) {
        state.selectedRouteId = null;
      }
      refreshAllUI();
      showToast(`Ruta "${route.name}" eliminada.`, 'success');
    }
    closeDeleteConfirm();
  } catch {
    showToast('Error de conexión al eliminar.', 'error');
  } finally {
    els.confirmDeleteBtn.disabled = false;
  }
}

async function fetchRoutes() {
  const res = await fetch('/api/routes');
  const data = await res.json();
  state.routes = data.routes || [];
  refreshAllUI();
}

async function checkSession() {
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    state.user = data.user || data.admin || null;
    state.admin = state.user?.role === 'admin' ? state.user : null;
    updateAdminUI(Boolean(state.admin));
  } catch {
    state.user = null;
    state.admin = null;
    updateAdminUI(false);
  }
}

// WebSocket Realtime
function connectWebSocket() {
  if (state.ws && (state.ws.readyState === WebSocket.OPEN || state.ws.readyState === WebSocket.CONNECTING)) {
    return;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
  state.ws = ws;

  ws.addEventListener('open', () => {
    if (state.gpsEnabled && state.sharingRouteId && state.lastCoords) {
      sendLocationShare();
    }
  });

  ws.addEventListener('message', (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }

    if (msg.type === 'welcome' || msg.type === 'live_buses') {
      state.liveBuses = Array.isArray(msg.buses) ? msg.buses : [];
      renderLiveCountBadge();
      renderRoutesList();
      renderRouteDetail();
      mapManager.renderLiveBuses(state.liveBuses, getRoutesById());
    } else if (msg.type === 'routes_updated') {
      state.routes = Array.isArray(msg.routes) ? msg.routes : [];
      refreshAllUI();
    }
  });

  ws.addEventListener('close', () => {
    clearTimeout(state.wsReconnectTimer);
    state.wsReconnectTimer = setTimeout(connectWebSocket, 3000);
  });
}

function sendLocationShare() {
  if (!state.ws || state.ws.readyState !== WebSocket.OPEN) return;

  if (!state.gpsEnabled || !state.sharingRouteId || !state.lastCoords) {
    state.ws.send(JSON.stringify({ type: 'location_share', enabled: false }));
    return;
  }

  state.ws.send(JSON.stringify({
    type: 'location_share',
    enabled: true,
    routeId: Number(state.sharingRouteId),
    lat: state.lastCoords.lat,
    lng: state.lastCoords.lng,
    accuracy: state.lastCoords.accuracy,
    speed: state.lastCoords.speed
  }));
}

function stopGpsTracking(showMessage = false) {
  if (state.watchId !== null) {
    navigator.geolocation.clearWatch(state.watchId);
    state.watchId = null;
  }
  state.gpsEnabled = false;
  state.lastCoords = null;
  els.gpsToggle.checked = false;
  els.gpsControlPill.classList.remove('is-on');
  els.gpsStatusLabel.textContent = 'Ubicación: Apagada';
  els.liveSharePanel.classList.add('hidden');

  mapManager.clearUserLocation();
  sendLocationShare();

  if (showMessage) {
    showToast('Ubicación en tiempo real apagada.');
  }
}

function startGpsTracking() {
  if (!('geolocation' in navigator)) {
    showToast('Tu navegador no soporta geolocalización.', 'error');
    els.gpsToggle.checked = false;
    return;
  }

  state.gpsEnabled = true;
  els.gpsControlPill.classList.add('is-on');
  els.gpsStatusLabel.textContent = 'Ubicación: Encendida';
  els.liveSharePanel.classList.remove('hidden');
  els.gpsAccuracyText.textContent = 'Solicitando permiso de ubicación...';

  let centeredOnce = false;
  state.watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const { latitude, longitude, accuracy, speed } = pos.coords;
      state.lastCoords = {
        lat: latitude,
        lng: longitude,
        accuracy,
        speed
      };
      els.gpsAccuracyText.textContent = `Señal GPS activa (±${Math.round(accuracy)} m)`;
      mapManager.updateUserLocation(latitude, longitude, accuracy, !centeredOnce);
      centeredOnce = true;

      if (state.sharingRouteId) {
        sendLocationShare();
      }
    },
    (err) => {
      let msg = 'No se pudo obtener tu ubicación.';
      if (err.code === 1) {
        msg = 'Permiso de ubicación denegado. Actívalo en tu navegador para usar tiempo real.';
      } else if (err.code === 2) {
        msg = 'Señal GPS no disponible en este momento.';
      } else if (err.code === 3) {
        msg = 'Tiempo de espera agotado al obtener ubicación.';
      }
      showToast(msg, 'error');
      stopGpsTracking(false);
    },
    {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 15000
    }
  );
}

// Event Listeners
els.gpsToggle.addEventListener('change', (e) => {
  if (e.target.checked) {
    // Mostrar aviso BETA antes de pedir permisos GPS
    els.gpsToggle.checked = false;
    els.gpsBetaModal.classList.remove('hidden');
  } else {
    stopGpsTracking(true);
  }
});

function closeGpsBetaModal() {
  els.gpsBetaModal.classList.add('hidden');
  if (!state.gpsEnabled) {
    els.gpsToggle.checked = false;
  }
}

els.closeGpsBetaBtn.addEventListener('click', closeGpsBetaModal);
els.cancelGpsBetaBtn.addEventListener('click', closeGpsBetaModal);
els.acceptGpsBetaBtn.addEventListener('click', () => {
  els.gpsBetaModal.classList.add('hidden');
  els.gpsToggle.checked = true;
  startGpsTracking();
});

els.centerOnMeBtn.addEventListener('click', () => {
  if (state.lastCoords) {
    mapManager.updateUserLocation(state.lastCoords.lat, state.lastCoords.lng, state.lastCoords.accuracy, true);
  }
});

els.shareBusSelect.addEventListener('change', (e) => {
  state.sharingRouteId = e.target.value;
  if (!state.gpsEnabled) return;

  if (state.sharingRouteId) {
    const route = state.routes.find((r) => String(r.id) === state.sharingRouteId);
    sendLocationShare();
    if (route) {
      showToast(`Compartiendo camión ${route.name} en tiempo real.`, 'success');
    }
  } else {
    sendLocationShare();
    showToast('Dejaste de compartir la ubicación del camión.');
  }
});

els.cityFocusBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    els.cityFocusBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    mapManager.focusCity(btn.dataset.focusCity);
  });
});

els.searchInput.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  renderRoutesList();
  refreshMap();
});

els.adminSearchInput.addEventListener('input', (e) => {
  state.adminSearchQuery = e.target.value;
  renderAdminRoutesList();
});

els.cityFilterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    els.cityFilterBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.cityFilter = btn.dataset.city;
    renderRoutesList();
    refreshMap();
  });
});

els.closeDetailBtn.addEventListener('click', () => {
  state.selectedRouteId = null;
  renderRoutesList();
  renderRouteDetail();
  refreshMap();
});

els.mobileDrawerBtn.addEventListener('click', () => {
  const collapsed = !els.sidebar.classList.contains('mobile-collapsed');
  setMobileDrawerCollapsed(collapsed);
});

// Unified Auth (Users + Admin) & Panel Navigation
function setAuthModalTab(tab) {
  const isLogin = tab === 'login';
  els.authTabLogin.classList.toggle('active', isLogin);
  els.authTabRegister.classList.toggle('active', !isLogin);
  els.authTabLogin.setAttribute('aria-selected', String(isLogin));
  els.authTabRegister.setAttribute('aria-selected', String(!isLogin));
  els.loginForm.classList.toggle('hidden', !isLogin);
  els.registerForm.classList.toggle('hidden', isLogin);
  els.loginError.classList.add('hidden');
  els.registerError.classList.add('hidden');
  els.authModalSubtitle.textContent = isLogin
    ? 'Ingresa con tu usuario o correo (pasajero o administrador).'
    : 'Crea una cuenta gratuita de pasajero para BUSGP La Laguna.';
}

els.authTabLogin.addEventListener('click', () => setAuthModalTab('login'));
els.authTabRegister.addEventListener('click', () => setAuthModalTab('register'));

els.openLoginBtn.addEventListener('click', () => {
  els.loginForm.reset();
  els.registerForm.reset();
  els.loginPassword.type = 'password';
  els.toggleLoginPassBtn.textContent = 'Ver';
  setAuthModalTab('login');
  els.loginModal.classList.remove('hidden');
  els.loginIdentifier.focus();
});

els.closeLoginModalBtn.addEventListener('click', () => {
  els.loginModal.classList.add('hidden');
});

els.toggleLoginPassBtn.addEventListener('click', () => {
  const hidden = els.loginPassword.type === 'password';
  els.loginPassword.type = hidden ? 'text' : 'password';
  els.toggleLoginPassBtn.textContent = hidden ? 'Ocultar' : 'Ver';
});

els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.loginError.classList.add('hidden');

  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: els.loginIdentifier.value.trim(),
        password: els.loginPassword.value
      })
    });
    const data = await res.json();
    if (!res.ok) {
      els.loginError.textContent = data.error || 'No se pudo iniciar sesión.';
      els.loginError.classList.remove('hidden');
      return;
    }

    state.user = data.user || data.admin;
    state.admin = state.user?.role === 'admin' ? state.user : null;
    els.loginModal.classList.add('hidden');
    updateAdminUI(Boolean(state.admin));
    if (state.admin) {
      showToast(`Bienvenido al Panel Admin, ${state.admin.username}`, 'success');
    } else {
      showToast(`Bienvenido, ${state.user.display_name || state.user.username}`, 'success');
    }
  } catch {
    els.loginError.textContent = 'Error de conexión.';
    els.loginError.classList.remove('hidden');
  }
});

els.registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.registerError.classList.add('hidden');

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: els.regUsername.value.trim(),
        email: els.regEmail.value.trim(),
        display_name: els.regDisplayName.value.trim(),
        password: els.regPassword.value
      })
    });
    const data = await res.json();
    if (!res.ok) {
      els.registerError.textContent = data.error || 'No se pudo crear la cuenta.';
      els.registerError.classList.remove('hidden');
      return;
    }

    state.user = data.user;
    state.admin = null;
    els.loginModal.classList.add('hidden');
    updateAdminUI(false);
    showToast(`Cuenta creada. ¡Bienvenido, ${state.user.display_name}!`, 'success');
  } catch {
    els.registerError.textContent = 'Error de conexión.';
    els.registerError.classList.remove('hidden');
  }
});

async function handleLogout() {
  await fetch('/api/auth/logout', { method: 'POST' });
  state.user = null;
  state.admin = null;
  updateAdminUI(false);
  refreshMap();
  showToast('Sesión cerrada.');
}

els.toggleAdminPanelBtn.addEventListener('click', () => {
  if (!state.admin) return;
  const next = state.sidebarMode === 'adminDashboard' ? 'public' : 'adminDashboard';
  setSidebarMode(next);
  refreshMap();
});

els.backToPublicBtn.addEventListener('click', () => {
  setSidebarMode('public');
  refreshMap();
});

els.logoutBtn.addEventListener('click', handleLogout);
els.userLogoutBtn.addEventListener('click', handleLogout);

function openPasswordModal() {
  els.passFormMsg.classList.add('hidden');
  els.changePassForm.reset();
  els.passwordModal.classList.remove('hidden');
}

els.changePassBtn.addEventListener('click', openPasswordModal);
els.userChangePassBtn.addEventListener('click', openPasswordModal);

els.closePassModalBtn.addEventListener('click', () => {
  els.passwordModal.classList.add('hidden');
});

els.changePassForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.passFormMsg.classList.add('hidden');

  try {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPassword: els.currentPassInput.value,
        newPassword: els.newPassInput.value
      })
    });
    const data = await res.json();
    if (!res.ok) {
      els.passFormMsg.textContent = data.error || 'Error al cambiar contraseña.';
      els.passFormMsg.classList.remove('hidden');
      return;
    }
    els.passwordModal.classList.add('hidden');
    showToast('Contraseña actualizada correctamente.', 'success');
  } catch {
    els.passFormMsg.textContent = 'Error de conexión.';
    els.passFormMsg.classList.remove('hidden');
  }
});

els.newRouteBtn.addEventListener('click', () => openRouteEditor(null));
els.dashNewRouteBtn.addEventListener('click', () => openRouteEditor(null));

els.editRouteBtn.addEventListener('click', () => {
  if (!state.admin || !state.selectedRouteId) return;
  const route = state.routes.find((r) => r.id === state.selectedRouteId);
  if (!route) return;
  openRouteEditor(route);
});

els.quickColorInput.addEventListener('change', (e) => {
  if (!state.admin || !state.selectedRouteId) return;
  updateRouteColor(state.selectedRouteId, e.target.value);
});

els.deleteRouteBtn.addEventListener('click', () => {
  if (!state.admin || !state.selectedRouteId) return;
  const route = state.routes.find((r) => r.id === state.selectedRouteId);
  if (!route) return;
  openDeleteConfirm({ type: 'single', route });
});

els.clearAllRoutesBtn.addEventListener('click', () => {
  if (!state.admin || state.routes.length === 0) return;
  openDeleteConfirm({ type: 'all' });
});

els.closeDeleteModalBtn.addEventListener('click', closeDeleteConfirm);
els.cancelDeleteBtn.addEventListener('click', closeDeleteConfirm);
els.confirmDeleteBtn.addEventListener('click', executePendingDelete);

// Initialize App
async function init() {
  await Promise.all([fetchRoutes(), checkSession()]);
  connectWebSocket();
}

init();
