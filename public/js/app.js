import { MapManager } from './mapManager.js';
import { AdminEditor } from './adminEditor.js';

const state = {
  routes: [],
  filteredRoutes: [],
  selectedRouteId: null,
  searchQuery: '',
  adminSearchQuery: '',
  cityFilter: 'todas',
  typeFilter: 'all', // 'all' | 'bus' | 'carpool'
  user: null,
  admin: null,
  profileData: null, // { profile, application, messages, myRoute }
  applications: [],
  reviewingAppId: null,
  adminTab: 'routes', // 'routes' | 'apps'
  sidebarMode: 'public', // 'public' | 'adminDashboard' | 'profile' | 'editor'
  pendingDelete: null, // { type: 'single', route } | { type: 'all' } | { type: 'myRoute' }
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
  typeFilterBtns: document.querySelectorAll('[data-route-type]'),
  cityFilterBtns: document.querySelectorAll('[data-city]'),
  routesCountText: document.getElementById('routesCountText'),
  showAllRoutesBtn: document.getElementById('showAllRoutesBtn'),
  liveBusesCountBadge: document.getElementById('liveBusesCountBadge'),
  routesList: document.getElementById('routesList'),
  detailCard: document.getElementById('routeDetailCard'),
  detailColorSwatch: document.getElementById('detailColorSwatch'),
  detailName: document.getElementById('detailName'),
  detailCities: document.getElementById('detailCities'),
  detailLiveBanner: document.getElementById('detailLiveBanner'),
  detailLiveText: document.getElementById('detailLiveText'),
  detailSummaryLabel: document.getElementById('detailSummaryLabel'),
  detailBusSummary: document.getElementById('detailBusSummary'),
  detailDriverRow: document.getElementById('detailDriverRow'),
  detailDriverInfo: document.getElementById('detailDriverInfo'),
  detailVehicleLabel: document.getElementById('detailVehicleLabel'),
  detailBusColor: document.getElementById('detailBusColor'),
  detailStopsRow: document.getElementById('detailStopsRow'),
  detailStopsCount: document.getElementById('detailStopsCount'),
  detailSpecs: document.getElementById('detailSpecs'),
  detailEstLabel: document.getElementById('detailEstLabel'),
  detailCostEst: document.getElementById('detailCostEst'),
  detailStuBox: document.getElementById('detailStuBox'),
  detailCostStu: document.getElementById('detailCostStu'),
  detailSenBox: document.getElementById('detailSenBox'),
  detailCostSen: document.getElementById('detailCostSen'),
  detailAdminActions: document.getElementById('detailAdminActions'),
  quickColorInput: document.getElementById('quickColorInput'),
  editRouteBtn: document.getElementById('editRouteBtn'),
  deleteRouteBtn: document.getElementById('deleteRouteBtn'),
  closeDetailBtn: document.getElementById('closeDetailBtn'),
  adminGuestActions: document.getElementById('adminGuestActions'),
  userLoggedActions: document.getElementById('userLoggedActions'),
  openProfileBtn: document.getElementById('openProfileBtn'),
  userNameBadge: document.getElementById('userNameBadge'),
  unreadMsgsBadge: document.getElementById('unreadMsgsBadge'),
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
  adminTabRoutesBtn: document.getElementById('adminTabRoutesBtn'),
  adminTabAppsBtn: document.getElementById('adminTabAppsBtn'),
  pendingAppsBadge: document.getElementById('pendingAppsBadge'),
  adminRoutesSection: document.getElementById('adminRoutesSection'),
  adminAppsSection: document.getElementById('adminAppsSection'),
  adminApplicationsList: document.getElementById('adminApplicationsList'),
  adminSearchInput: document.getElementById('adminSearchInput'),
  adminRoutesCount: document.getElementById('adminRoutesCount'),
  adminShowAllBtn: document.getElementById('adminShowAllBtn'),
  clearAllRoutesBtn: document.getElementById('clearAllRoutesBtn'),
  adminRoutesList: document.getElementById('adminRoutesList'),
  // Profile panel elements
  profilePanel: document.getElementById('profilePanel'),
  closeProfileBtn: document.getElementById('closeProfileBtn'),
  userChangePassBtn: document.getElementById('userChangePassBtn'),
  markReadMsgsBtn: document.getElementById('markReadMsgsBtn'),
  profileMessagesList: document.getElementById('profileMessagesList'),
  profileForm: document.getElementById('profileForm'),
  profDisplayName: document.getElementById('profDisplayName'),
  profEmail: document.getElementById('profEmail'),
  profPhone: document.getElementById('profPhone'),
  profUniversity: document.getElementById('profUniversity'),
  profileFormError: document.getElementById('profileFormError'),
  saveProfileBtn: document.getElementById('saveProfileBtn'),
  driverStatusPill: document.getElementById('driverStatusPill'),
  driverPendingNotice: document.getElementById('driverPendingNotice'),
  driverApprovedControls: document.getElementById('driverApprovedControls'),
  myRouteSummaryBox: document.getElementById('myRouteSummaryBox'),
  openMyRouteEditorBtn: document.getElementById('openMyRouteEditorBtn'),
  deleteMyRouteBtn: document.getElementById('deleteMyRouteBtn'),
  driverApplyForm: document.getElementById('driverApplyForm'),
  docCredential: document.getElementById('docCredential'),
  docKardex: document.getElementById('docKardex'),
  docTranscript: document.getElementById('docTranscript'),
  driverApplyError: document.getElementById('driverApplyError'),
  submitDriverAppBtn: document.getElementById('submitDriverAppBtn'),
  // Auth & modals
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
  appReviewModal: document.getElementById('appReviewModal'),
  closeAppReviewBtn: document.getElementById('closeAppReviewBtn'),
  appReviewApplicantInfo: document.getElementById('appReviewApplicantInfo'),
  appReviewDocsGrid: document.getElementById('appReviewDocsGrid'),
  appReviewNote: document.getElementById('appReviewNote'),
  rejectAppBtn: document.getElementById('rejectAppBtn'),
  approveAppBtn: document.getElementById('approveAppBtn'),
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
  onSaved: async (savedRoute, savedMode) => {
    const idx = state.routes.findIndex((r) => r.id === savedRoute.id);
    if (idx >= 0) {
      state.routes[idx] = savedRoute;
    } else {
      state.routes.push(savedRoute);
    }
    state.selectedRouteId = savedRoute.id;
    if (savedMode === 'carpool') {
      await fetchProfile();
      setSidebarMode('profile');
    } else {
      setSidebarMode(state.admin ? 'adminDashboard' : 'public');
    }
    refreshAllUI();
    mapManager.fitRoute(savedRoute);
  },
  onCancel: (prevMode) => {
    if (prevMode === 'carpool') {
      setSidebarMode('profile');
    } else {
      setSidebarMode(state.admin ? 'adminDashboard' : 'public');
    }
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
  els.profilePanel.classList.toggle('hidden', mode !== 'profile');
  els.toggleAdminPanelBtn.classList.toggle('is-active', mode === 'adminDashboard');
  els.toggleAdminPanelBtn.textContent = mode === 'adminDashboard' ? 'Vista Pasajero' : 'Panel Admin';
  if (els.openProfileBtn) {
    els.openProfileBtn.classList.toggle('is-active', mode === 'profile');
  }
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
    route.specifications,
    route.driver_name || '',
    route.driver_university || ''
  ].join(' '));
  return terms.every((t) => haystack.includes(t));
}

function applyFilters() {
  const cityFilter = normalizeText(state.cityFilter);

  state.filteredRoutes = state.routes.filter((route) => {
    if (state.typeFilter !== 'all' && route.route_type !== state.typeFilter) {
      return false;
    }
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
    const isCarpool = route.route_type === 'carpool';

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
    swatch.style.backgroundColor = isCarpool ? '#6b7280' : route.route_color;
    const nameSpan = document.createElement('span');
    nameSpan.textContent = route.name;
    title.append(swatch, nameSpan);

    const fareChip = document.createElement('span');
    fareChip.className = 'route-fare-chip';
    fareChip.textContent = formatMoney(route.cost_estimated);

    top.append(title, fareChip);

    const meta = document.createElement('div');
    meta.className = 'route-card-meta';

    if (isCarpool) {
      const typePill = document.createElement('span');
      typePill.className = 'type-badge-carpool';
      typePill.textContent = '🚗 Auto';
      meta.appendChild(typePill);
    }

    const citiesText = document.createElement('span');
    citiesText.textContent = route.cities.join(', ');
    meta.appendChild(citiesText);

    if (isCarpool && Array.isArray(route.stops) && route.stops.length > 0) {
      const stopsPill = document.createElement('span');
      stopsPill.className = 'stops-badge-gold';
      stopsPill.textContent = `${route.stops.length} ⭐`;
      meta.appendChild(stopsPill);
    }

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
      ? 'No hay rutas en el mapa. Usa "+ Trazar nueva ruta de camión" para crear una.'
      : 'Ninguna ruta coincide con el filtro.';
    els.adminRoutesList.appendChild(empty);
    return;
  }

  for (const route of list) {
    const isCarpool = route.route_type === 'carpool';
    const row = document.createElement('div');
    row.className = 'admin-route-row';
    row.setAttribute('role', 'listitem');

    const top = document.createElement('div');
    top.className = 'admin-route-top';

    if (isCarpool) {
      const grayDot = document.createElement('span');
      grayDot.className = 'color-swatch-lg';
      grayDot.style.backgroundColor = '#6b7280';
      grayDot.title = 'Ruta de estudiante (Gris fijo)';
      top.appendChild(grayDot);
    } else {
      const colorInput = document.createElement('input');
      colorInput.type = 'color';
      colorInput.className = 'admin-inline-color';
      colorInput.value = route.route_color || '#16a34a';
      colorInput.title = 'Cambiar color de la ruta';
      colorInput.setAttribute('aria-label', `Cambiar color de ${route.name}`);
      colorInput.addEventListener('change', () => updateRouteColor(route.id, colorInput.value));
      top.appendChild(colorInput);
    }

    const info = document.createElement('div');
    info.className = 'admin-route-info';
    const title = document.createElement('strong');
    title.textContent = `${isCarpool ? '🚗 ' : '🚌 '}${route.name}`;
    const sub = document.createElement('span');
    const ptsCount = Array.isArray(route.points) ? route.points.length : 0;
    const stopsExtra = isCarpool ? ` · ${(route.stops || []).length} paradas ⭐` : '';
    sub.textContent = `${route.cities.join(', ')} · ${ptsCount} pts${stopsExtra} · ${formatMoney(route.cost_estimated)}`;
    info.append(title, sub);

    top.appendChild(info);

    const actions = document.createElement('div');
    actions.className = 'admin-route-actions';

    if (!isCarpool) {
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-primary btn-xs btn-edit-main';
      editBtn.textContent = 'Editar / Trazar';
      editBtn.addEventListener('click', () => openRouteEditor(route, 'admin'));
      actions.appendChild(editBtn);
    }

    const focusBtn = document.createElement('button');
    focusBtn.type = 'button';
    focusBtn.className = 'btn btn-outline btn-xs';
    focusBtn.textContent = 'Ver';
    focusBtn.addEventListener('click', () => {
      state.selectedRouteId = route.id;
      updateShowAllButtons();
      refreshMap();
      mapManager.fitRoute(route);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger btn-xs';
    delBtn.textContent = 'Eliminar';
    delBtn.addEventListener('click', () => openDeleteConfirm({ type: 'single', route }));

    actions.append(focusBtn, delBtn);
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

  const isCarpool = route.route_type === 'carpool';
  els.detailCard.classList.remove('hidden');
  els.detailColorSwatch.style.backgroundColor = isCarpool ? '#6b7280' : route.route_color;
  els.detailName.textContent = route.name;
  els.detailCities.textContent = `${isCarpool ? '🚗 Ruta asociada · ' : ''}${route.cities.join(' · ')}`;

  const liveCount = state.liveBuses.filter((b) => b.routeId === route.id).length;
  if (liveCount > 0) {
    els.detailLiveBanner.classList.remove('hidden');
    els.detailLiveText.textContent = `${liveCount} ${liveCount === 1 ? 'unidad compartiendo' : 'unidades compartiendo'} ubicación en tiempo real`;
  } else {
    els.detailLiveBanner.classList.add('hidden');
  }

  els.detailSummaryLabel.textContent = isCarpool ? 'Ruta de estudiante' : 'Camión';
  els.detailBusSummary.textContent = `${route.name} — ${route.cities.join(', ')}`;

  if (isCarpool) {
    els.detailDriverRow.classList.remove('hidden');
    const driverParts = [route.driver_name || 'Estudiante verificado'];
    if (route.driver_university) driverParts.push(route.driver_university);
    if (route.driver_phone) driverParts.push(`Tel/WA: ${route.driver_phone}`);
    els.detailDriverInfo.textContent = driverParts.join(' · ');

    els.detailStopsRow.classList.remove('hidden');
    const stopsLen = Array.isArray(route.stops) ? route.stops.length : 0;
    els.detailStopsCount.textContent = `${stopsLen} ${stopsLen === 1 ? 'punto dorado' : 'puntos dorados'} marcados en el mapa`;
  } else {
    els.detailDriverRow.classList.add('hidden');
    els.detailStopsRow.classList.add('hidden');
  }

  els.detailVehicleLabel.textContent = isCarpool ? 'Descripción del carro' : 'Color del camión';
  els.detailBusColor.textContent = route.bus_color_desc;
  els.detailSpecs.textContent = route.specifications;

  els.detailEstLabel.textContent = isCarpool ? 'Precio del viaje' : 'Costo estimado';
  els.detailCostEst.textContent = formatMoney(route.cost_estimated);
  els.detailStuBox.classList.toggle('hidden', isCarpool);
  els.detailSenBox.classList.toggle('hidden', isCarpool);
  els.detailCostStu.textContent = formatMoney(route.cost_student);
  els.detailCostSen.textContent = formatMoney(route.cost_senior);

  if (state.admin) {
    els.detailAdminActions.classList.remove('hidden');
    els.quickColorInput.parentElement.classList.toggle('hidden', isCarpool);
    els.editRouteBtn.classList.toggle('hidden', isCarpool);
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
    const prefix = route.route_type === 'carpool' ? '🚗 ' : '🚌 ';
    opt.textContent = `${prefix}${route.name} (${route.cities.join(', ')})`;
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
  els.liveBusesCountBadge.textContent = `${count} ${count === 1 ? 'en vivo' : 'en vivo'}`;
}

function refreshMap() {
  const hideRouteId = adminEditor.isOpen ? adminEditor.editingRouteId : null;
  const routesToShow = state.sidebarMode === 'public' && (
    state.filteredRoutes.length > 0 || state.searchQuery || state.cityFilter !== 'todas' || state.typeFilter !== 'all'
  )
    ? state.filteredRoutes
    : state.routes;

  mapManager.renderRoutes(routesToShow, state.selectedRouteId, hideRouteId);
  mapManager.renderLiveBuses(state.liveBuses, getRoutesById());
}

function updateShowAllButtons() {
  const showingAll = state.selectedRouteId == null;
  if (els.showAllRoutesBtn) els.showAllRoutesBtn.classList.toggle('is-all', showingAll);
  if (els.adminShowAllBtn) els.adminShowAllBtn.classList.toggle('is-all', showingAll);
}

function showAllRoutes() {
  state.selectedRouteId = null;
  renderRoutesList();
  renderRouteDetail();
  updateShowAllButtons();
  refreshMap();
  mapManager.focusCity('laguna');
}

function refreshAllUI() {
  renderRoutesList();
  renderAdminRoutesList();
  renderRouteDetail();
  renderShareBusOptions();
  renderLiveCountBadge();
  updateShowAllButtons();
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
  updateShowAllButtons();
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
    fetchAdminApplications();
  } else if (state.user) {
    els.adminGuestActions.classList.add('hidden');
    els.adminLoggedActions.classList.add('hidden');
    els.userLoggedActions.classList.remove('hidden');
    els.userNameBadge.textContent = `Perfil: ${state.user.display_name || state.user.username}`;
    if (state.sidebarMode === 'adminDashboard') {
      setSidebarMode('public');
    } else {
      setSidebarMode(state.sidebarMode);
    }
    fetchProfile();
  } else {
    els.adminGuestActions.classList.remove('hidden');
    els.userLoggedActions.classList.add('hidden');
    els.adminLoggedActions.classList.add('hidden');
    state.profileData = null;
    state.applications = [];
    setSidebarMode('public');
  }
  renderRouteDetail();
}

function openRouteEditor(route = null, mode = 'admin') {
  if (mode === 'admin' && !state.admin) return;
  if (mode === 'carpool' && (!state.user || state.user.driver_status !== 'approved')) return;
  setMobileDrawerCollapsed(false);
  setSidebarMode('editor');
  adminEditor.open(route, mode);
  refreshMap();
}

// Profile, Messages & Associate Route
function renderProfilePanel() {
  if (!state.profileData) return;
  const { profile, messages, myRoute } = state.profileData;

  state.user = { ...state.user, ...profile };
  els.userNameBadge.textContent = `Perfil: ${profile.display_name || profile.username}`;

  // Unread badge
  const unreadCount = (messages || []).filter((m) => !m.is_read).length;
  els.unreadMsgsBadge.textContent = String(unreadCount);
  els.unreadMsgsBadge.classList.toggle('hidden', unreadCount === 0);

  // Messages list
  els.profileMessagesList.innerHTML = '';
  if (!messages || messages.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted-xs';
    empty.textContent = 'No tienes mensajes o alertas por el momento.';
    els.profileMessagesList.appendChild(empty);
  } else {
    for (const msg of messages) {
      const card = document.createElement('div');
      card.className = `msg-alert-card ${msg.msg_type || 'info'} ${msg.is_read ? '' : 'unread'}`;
      const title = document.createElement('strong');
      title.textContent = msg.title;
      const body = document.createElement('span');
      body.textContent = msg.body;
      const time = document.createElement('span');
      time.className = 'msg-alert-time';
      time.textContent = String(msg.created_at || '').slice(0, 16).replace('T', ' ');
      card.append(title, body, time);
      els.profileMessagesList.appendChild(card);
    }
  }

  // Basic info form
  els.profDisplayName.value = profile.display_name || '';
  els.profEmail.value = profile.email || '';
  els.profPhone.value = profile.phone || '';
  els.profUniversity.value = profile.university || '';

  // Driver / Associate Route status
  const status = profile.driver_status || 'none';
  const statusMap = {
    none: { label: 'Sin solicitud', cls: '' },
    pending: { label: 'En revisión', cls: 'pending' },
    approved: { label: 'Aprobado', cls: 'approved' },
    rejected: { label: 'No admitido', cls: 'rejected' }
  };
  const info = statusMap[status] || statusMap.none;
  els.driverStatusPill.textContent = info.label;
  els.driverStatusPill.className = `status-pill ${info.cls}`;

  els.driverPendingNotice.classList.toggle('hidden', status !== 'pending');
  els.driverApprovedControls.classList.toggle('hidden', status !== 'approved');
  els.driverApplyForm.classList.toggle('hidden', status === 'pending' || status === 'approved');

  if (status === 'approved') {
    if (myRoute) {
      els.myRouteSummaryBox.classList.remove('hidden');
      const stopsLen = Array.isArray(myRoute.stops) ? myRoute.stops.length : 0;
      els.myRouteSummaryBox.innerHTML =
        `<strong>${myRoute.name}</strong><br/>` +
        `${myRoute.cities.join(', ')} · ${stopsLen} paradas ⭐ · ${formatMoney(myRoute.cost_estimated)}`;
      els.deleteMyRouteBtn.classList.remove('hidden');
      els.openMyRouteEditorBtn.textContent = 'Editar mi ruta';
    } else {
      els.myRouteSummaryBox.classList.add('hidden');
      els.deleteMyRouteBtn.classList.add('hidden');
      els.openMyRouteEditorBtn.textContent = 'Trazar mi ruta (Gris + ⭐)';
    }
  }
}

async function fetchProfile() {
  if (!state.user || state.admin) return;
  try {
    const res = await fetch('/api/profile', { credentials: 'same-origin' });
    if (!res.ok) return;
    state.profileData = await res.json();
    renderProfilePanel();
  } catch {
    // ignore transient error
  }
}

async function readAndCompressFile(file, label) {
  if (!file) throw new Error(`Falta seleccionar el archivo de ${label}.`);
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const isImg = file.type.startsWith('image/');
  if (!isPdf && !isImg) {
    throw new Error(`El archivo de "${label}" debe ser imagen (JPG/PNG/WebP) o PDF.`);
  }

  const rawDataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`No se pudo leer "${label}".`));
    reader.readAsDataURL(file);
  });

  if (isPdf || file.size <= 700 * 1024) {
    if (file.size > 3 * 1024 * 1024) {
      throw new Error(`El PDF de "${label}" supera 3 MB.`);
    }
    return rawDataUrl;
  }

  // Compress large smartphone photos automatically to stay lightweight in DB
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1280;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => reject(new Error(`No se pudo procesar la imagen de "${label}".`));
    img.src = rawDataUrl;
  });
}

// Admin Applications Review
async function fetchAdminApplications() {
  if (!state.admin) return;
  try {
    const res = await fetch('/api/admin/applications', { credentials: 'same-origin' });
    if (!res.ok) return;
    const data = await res.json();
    state.applications = data.applications || [];
    renderAdminApplicationsList();
  } catch {
    // ignore
  }
}

function renderAdminApplicationsList() {
  if (!state.admin) return;
  const pendingCount = state.applications.filter((a) => a.status === 'pending').length;
  els.pendingAppsBadge.textContent = String(pendingCount);
  els.pendingAppsBadge.classList.toggle('hidden', pendingCount === 0);

  els.adminApplicationsList.innerHTML = '';
  if (state.applications.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'No hay solicitudes de "Asocia tu ruta" todavía.';
    els.adminApplicationsList.appendChild(empty);
    return;
  }

  const labels = { pending: 'Pendiente', approved: 'Aprobado', rejected: 'No admitido' };

  for (const app of state.applications) {
    const card = document.createElement('div');
    card.className = 'admin-route-row';

    const top = document.createElement('div');
    top.className = 'admin-route-top';

    const info = document.createElement('div');
    info.className = 'admin-route-info';
    const title = document.createElement('strong');
    title.textContent = `${app.display_name} (@${app.username})`;
    const sub = document.createElement('span');
    sub.textContent = `${app.university || 'Sin universidad'} · ${app.phone || app.email}`;
    info.append(title, sub);

    const pill = document.createElement('span');
    pill.className = `status-pill ${app.status}`;
    pill.textContent = labels[app.status] || app.status;

    top.append(info, pill);

    const actions = document.createElement('div');
    actions.className = 'admin-route-actions';
    const reviewBtn = document.createElement('button');
    reviewBtn.type = 'button';
    reviewBtn.className = 'btn btn-primary btn-xs btn-edit-main';
    reviewBtn.textContent = 'Revisar documentos';
    reviewBtn.addEventListener('click', () => openAppReviewModal(app.id));
    actions.appendChild(reviewBtn);

    card.append(top, actions);
    els.adminApplicationsList.appendChild(card);
  }
}

async function openAppReviewModal(appId) {
  try {
    const res = await fetch(`/api/admin/applications/${appId}`, { credentials: 'same-origin' });
    const data = await res.json();
    if (!res.ok || !data.application) {
      showToast('No se pudo cargar la solicitud.', 'error');
      return;
    }
    const app = data.application;
    state.reviewingAppId = app.id;
    els.appReviewNote.value = app.admin_note || '';
    els.appReviewApplicantInfo.innerHTML =
      `<strong>${app.display_name}</strong> (@${app.username})<br/>` +
      `Correo: ${app.email} · Teléfono: ${app.phone || 'Sin capturar'}<br/>` +
      `Universidad / Carrera: ${app.university || 'Sin capturar'}`;

    els.appReviewDocsGrid.innerHTML = '';
    const docs = [
      { label: '1. Credencial universitaria', dataUrl: app.credential_data },
      { label: '2. Kardex', dataUrl: app.kardex_data },
      { label: '3. Historial académico activo', dataUrl: app.transcript_data }
    ];

    for (const d of docs) {
      const box = document.createElement('div');
      box.className = 'review-doc-card';
      const title = document.createElement('strong');
      title.textContent = d.label;
      box.appendChild(title);

      if (d.dataUrl.startsWith('data:application/pdf')) {
        const pdfBox = document.createElement('div');
        pdfBox.className = 'review-doc-pdf';
        pdfBox.textContent = 'Documento PDF';
        box.appendChild(pdfBox);
      } else {
        const img = document.createElement('img');
        img.src = d.dataUrl;
        img.alt = d.label;
        box.appendChild(img);
      }

      const openLink = document.createElement('a');
      openLink.href = d.dataUrl;
      openLink.target = '_blank';
      openLink.rel = 'noopener';
      openLink.download = `${d.label.replace(/\s+/g, '_')}`;
      openLink.className = 'btn btn-outline btn-xs';
      openLink.textContent = 'Abrir / Descargar';
      box.appendChild(openLink);

      els.appReviewDocsGrid.appendChild(box);
    }

    els.appReviewModal.classList.remove('hidden');
  } catch {
    showToast('Error al cargar documentos.', 'error');
  }
}

async function submitAppReview(decision) {
  if (!state.reviewingAppId) return;
  els.approveAppBtn.disabled = true;
  els.rejectAppBtn.disabled = true;

  try {
    const res = await fetch(`/api/admin/applications/${state.reviewingAppId}/review`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        decision,
        note: els.appReviewNote.value.trim()
      })
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Error al revisar solicitud.', 'error');
      return;
    }
    els.appReviewModal.classList.add('hidden');
    state.reviewingAppId = null;
    await fetchAdminApplications();
    showToast(
      decision === 'approved'
        ? 'Usuario aprobado. Se le envió alerta y se liberó su creación de ruta.'
        : 'Solicitud marcada como no admitida. Se envió alerta al perfil del usuario.',
      decision === 'approved' ? 'success' : 'info'
    );
  } catch {
    showToast('Error de conexión al guardar revisión.', 'error');
  } finally {
    els.approveAppBtn.disabled = false;
    els.rejectAppBtn.disabled = false;
  }
}

async function updateRouteColor(routeId, newColor) {
  try {
    const res = await fetch(`/api/routes/${routeId}/color`, {
      method: 'PATCH',
      credentials: 'same-origin',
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
  } else if (target.type === 'myRoute') {
    els.confirmDeleteMessage.textContent = '¿Seguro que quieres eliminar tu ruta asociada del mapa?';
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
  if (!state.pendingDelete) return;
  const target = state.pendingDelete;
  els.confirmDeleteBtn.disabled = true;

  try {
    if (target.type === 'myRoute') {
      const res = await fetch('/api/my-route', { method: 'DELETE', credentials: 'same-origin' });
      if (!res.ok) {
        showToast('No se pudo eliminar tu ruta.', 'error');
        return;
      }
      if (state.profileData?.myRoute) {
        state.routes = state.routes.filter((r) => r.id !== state.profileData.myRoute.id);
        if (state.selectedRouteId === state.profileData.myRoute.id) state.selectedRouteId = null;
      }
      await fetchProfile();
      refreshAllUI();
      showToast('Tu ruta fue eliminada del mapa.', 'success');
      closeDeleteConfirm();
      return;
    }

    if (!state.admin) return;
    if (target.type === 'all') {
      const res = await fetch('/api/routes', {
        method: 'DELETE',
        credentials: 'same-origin',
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
      const res = await fetch(`/api/routes/${route.id}`, { method: 'DELETE', credentials: 'same-origin' });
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
    const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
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
      state.lastCoords = { lat: latitude, lng: longitude, accuracy, speed };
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
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
  );
}

// Event Listeners
els.gpsToggle.addEventListener('change', (e) => {
  if (e.target.checked) {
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
      showToast(`Compartiendo ${route.name} en tiempo real.`, 'success');
    }
  } else {
    sendLocationShare();
    showToast('Dejaste de compartir la ubicación en vivo.');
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

els.typeFilterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    els.typeFilterBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.typeFilter = btn.dataset.routeType;
    renderRoutesList();
    refreshMap();
  });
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

els.closeDetailBtn.addEventListener('click', showAllRoutes);
els.showAllRoutesBtn.addEventListener('click', showAllRoutes);
els.adminShowAllBtn.addEventListener('click', showAllRoutes);

els.mobileDrawerBtn.addEventListener('click', () => {
  const collapsed = !els.sidebar.classList.contains('mobile-collapsed');
  setMobileDrawerCollapsed(collapsed);
});

// Profile Panel Events
els.openProfileBtn.addEventListener('click', async () => {
  if (!state.user || state.admin) return;
  const next = state.sidebarMode === 'profile' ? 'public' : 'profile';
  setSidebarMode(next);
  if (next === 'profile') {
    setMobileDrawerCollapsed(false);
    await fetchProfile();
  }
  refreshMap();
});

els.closeProfileBtn.addEventListener('click', () => {
  setSidebarMode('public');
  refreshMap();
});

els.markReadMsgsBtn.addEventListener('click', async () => {
  await fetch('/api/profile/messages/read', { method: 'POST', credentials: 'same-origin' });
  await fetchProfile();
});

els.profileForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.profileFormError.classList.add('hidden');
  els.saveProfileBtn.disabled = true;

  try {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        display_name: els.profDisplayName.value.trim(),
        email: els.profEmail.value.trim(),
        phone: els.profPhone.value.trim(),
        university: els.profUniversity.value.trim()
      })
    });
    const data = await res.json();
    if (!res.ok) {
      els.profileFormError.textContent = data.error || 'No se pudo actualizar el perfil.';
      els.profileFormError.classList.remove('hidden');
      return;
    }
    state.user = data.profile;
    await fetchProfile();
    showToast('Perfil actualizado.', 'success');
  } catch {
    els.profileFormError.textContent = 'Error de conexión.';
    els.profileFormError.classList.remove('hidden');
  } finally {
    els.saveProfileBtn.disabled = false;
  }
});

els.driverApplyForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.driverApplyError.classList.add('hidden');
  els.submitDriverAppBtn.disabled = true;
  els.submitDriverAppBtn.textContent = 'Subiendo documentos...';

  try {
    const [credentialData, kardexData, transcriptData] = await Promise.all([
      readAndCompressFile(els.docCredential.files[0], 'Credencial universitaria'),
      readAndCompressFile(els.docKardex.files[0], 'Kardex'),
      readAndCompressFile(els.docTranscript.files[0], 'Historial académico')
    ]);

    const res = await fetch('/api/driver-application', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credential_data: credentialData,
        kardex_data: kardexData,
        transcript_data: transcriptData
      })
    });
    const data = await res.json();
    if (!res.ok) {
      els.driverApplyError.textContent = data.error || 'No se pudo enviar la solicitud.';
      els.driverApplyError.classList.remove('hidden');
      return;
    }

    els.driverApplyForm.reset();
    state.user = data.user;
    await fetchProfile();
    showToast('Solicitud enviada. El Administrador revisará tus documentos.', 'success');
  } catch (err) {
    els.driverApplyError.textContent = err.message || 'Error al procesar los documentos.';
    els.driverApplyError.classList.remove('hidden');
  } finally {
    els.submitDriverAppBtn.disabled = false;
    els.submitDriverAppBtn.textContent = 'Enviar solicitud al Administrador';
  }
});

els.openMyRouteEditorBtn.addEventListener('click', () => {
  const myRoute = state.profileData?.myRoute || null;
  openRouteEditor(myRoute, 'carpool');
});

els.deleteMyRouteBtn.addEventListener('click', () => {
  openDeleteConfirm({ type: 'myRoute' });
});

// Admin Tabs & Review Modal
function setAdminTab(tab) {
  state.adminTab = tab;
  const isRoutes = tab === 'routes';
  els.adminTabRoutesBtn.classList.toggle('active', isRoutes);
  els.adminTabAppsBtn.classList.toggle('active', !isRoutes);
  els.adminRoutesSection.classList.toggle('hidden', !isRoutes);
  els.adminAppsSection.classList.toggle('hidden', isRoutes);
  if (!isRoutes) {
    fetchAdminApplications();
  }
}

els.adminTabRoutesBtn.addEventListener('click', () => setAdminTab('routes'));
els.adminTabAppsBtn.addEventListener('click', () => setAdminTab('apps'));
els.closeAppReviewBtn.addEventListener('click', () => {
  els.appReviewModal.classList.add('hidden');
  state.reviewingAppId = null;
});
els.approveAppBtn.addEventListener('click', () => submitAppReview('approved'));
els.rejectAppBtn.addEventListener('click', () => submitAppReview('rejected'));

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
      credentials: 'same-origin',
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
      credentials: 'same-origin',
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
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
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
      credentials: 'same-origin',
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

els.newRouteBtn.addEventListener('click', () => openRouteEditor(null, 'admin'));
els.dashNewRouteBtn.addEventListener('click', () => openRouteEditor(null, 'admin'));

els.editRouteBtn.addEventListener('click', () => {
  if (!state.admin || !state.selectedRouteId) return;
  const route = state.routes.find((r) => r.id === state.selectedRouteId);
  if (!route) return;
  openRouteEditor(route, 'admin');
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
