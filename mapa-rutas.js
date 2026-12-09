/**
 * ============================================================================
 * MAPA-RUTAS.JS — UBICACIÓN DUAL, PUNTOS OPERATIVOS Y RUTAS CON COSTO
 * Stack 100% Gratuito: Leaflet + OpenStreetMap
 * ============================================================================
 */
'use strict';

const MapaRutasState = {
  map: null,
  capaMarcadores: null,
  lineaRuta: null,
  paradasSeleccionadasIds: [],
  modoCapturaBaseEnMapa: false,
  ultimaRutaCalculada: null
};

// ============================================================================
// 1. INICIALIZACIÓN Y CONTROL DE UBICACIÓN DUAL DEL MEDIADOR
// ============================================================================
function inicializarMapaOperativo(contenedorId = 'mapa-operativo') {
  const cont = document.getElementById(contenedorId);
  if (!cont || typeof L === 'undefined') return null;

  if (MapaRutasState.map) {
    MapaRutasState.map.invalidateSize();
    actualizarMarcadoresMapa();
    return MapaRutasState.map;
  }

  const origen = obtenerUbicacionActivaMediador();
  const primerPuntoConCoords = obtenerPrimerPuntoConCoordenadas();
  const centroInicial = origen
    ? [origen.lat, origen.lng]
    : (primerPuntoConCoords ? [primerPuntoConCoords.lat, primerPuntoConCoords.lng] : [0, 0]);

  const zoomInicial = (origen || primerPuntoConCoords) ? 13 : 2;

  const map = L.map(contenedorId, { zoomControl: true }).setView(centroInicial, zoomInicial);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 19
  }).addTo(map);

  MapaRutasState.map = map;
  MapaRutasState.capaMarcadores = L.layerGroup().addTo(map);

  map.on('click', (e) => {
    if (!MapaRutasState.modoCapturaBaseEnMapa) return;
    const refInput = document.getElementById('input-referencia-base-fija');
    const referencia = refInput ? refInput.value : 'Base Fija marcada en mapa';
    guardarBaseFijaMediador(e.latlng.lat, e.latlng.lng, referencia);
    MapaRutasState.modoCapturaBaseEnMapa = false;
    map.getContainer().classList.remove('modo-captura-base');
    actualizarMarcadoresMapa();
    renderizarEstadoUbicacionMapaUI();
  });

  actualizarMarcadoresMapa();
  renderizarEstadoUbicacionMapaUI();
  return map;
}

function obtenerPrimerPuntoConCoordenadas() {
  const todos = [...AppState.clientes, ...AppState.proveedores];
  return todos.find((p) => Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))) || null;
}

function activarCapturaBaseEnMapa() {
  MapaRutasState.modoCapturaBaseEnMapa = true;
  if (MapaRutasState.map) {
    MapaRutasState.map.getContainer().classList.add('modo-captura-base');
  }
  mostrarNotificacion('Toca en el mapa el punto exacto de tu Base Fija.', 'info');
}

async function fijarBaseFijaConGpsActual() {
  const coords = await actualizarGpsMovilMediador();
  if (!coords) return;
  const refInput = document.getElementById('input-referencia-base-fija');
  const referencia = refInput ? refInput.value : 'Base Fija (GPS)';
  guardarBaseFijaMediador(coords.lat, coords.lng, referencia);
  actualizarMarcadoresMapa();
  renderizarEstadoUbicacionMapaUI();
}

async function seleccionarModoUbicacion(modo) {
  establecerModoUbicacionMediador(modo);
  if (modo === 'movil') {
    await actualizarGpsMovilMediador();
  }
  actualizarMarcadoresMapa();
  renderizarEstadoUbicacionMapaUI();
}

// ============================================================================
// 2. PUNTOS DE CLIENTES Y PROVEEDORES + MARCADORES EN MAPA
// ============================================================================
function obtenerPuntosOperativosConDistancia() {
  const origen = obtenerUbicacionActivaMediador();
  const puntos = [];

  AppState.clientes.forEach((c) => {
    const lat = Number(c.lat);
    const lng = Number(c.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const distKm = origen ? calcularDistanciaKm(origen.lat, origen.lng, lat, lng) : null;
    puntos.push({
      id: c.id,
      tipo: 'cliente',
      nombre: c.nombre,
      zona: c.zona || '',
      lat,
      lng,
      distKm
    });
  });

  AppState.proveedores.forEach((p) => {
    const lat = Number(p.lat);
    const lng = Number(p.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const distKm = origen ? calcularDistanciaKm(origen.lat, origen.lng, lat, lng) : null;
    puntos.push({
      id: p.id,
      tipo: 'proveedor',
      nombre: p.nombre,
      zona: p.zona || '',
      lat,
      lng,
      distKm
    });
  });

  return puntos;
}

function alternarParadaRuta(puntoId) {
  const idx = MapaRutasState.paradasSeleccionadasIds.indexOf(puntoId);
  if (idx >= 0) {
    MapaRutasState.paradasSeleccionadasIds.splice(idx, 1);
  } else {
    MapaRutasState.paradasSeleccionadasIds.push(puntoId);
  }
  renderizarSelectorParadasUI();
  actualizarMarcadoresMapa();
}

function actualizarMarcadoresMapa() {
  if (!MapaRutasState.map || !MapaRutasState.capaMarcadores) return;
  MapaRutasState.capaMarcadores.clearLayers();

  const origen = obtenerUbicacionActivaMediador();
  const bounds = [];

  if (origen) {
    const marcadorMediador = L.circleMarker([origen.lat, origen.lng], {
      radius: 9,
      weight: 2,
      fillOpacity: 0.9
    }).bindPopup(`<strong>Mediador (${escapeHtml(origen.etiqueta)})</strong>`);
    marcadorMediador.addTo(MapaRutasState.capaMarcadores);
    bounds.push([origen.lat, origen.lng]);
  }

  const puntos = obtenerPuntosOperativosConDistancia();
  puntos.forEach((pt) => {
    const seleccionada = MapaRutasState.paradasSeleccionadasIds.includes(pt.id);
    const marker = L.marker([pt.lat, pt.lng], { opacity: seleccionada ? 1 : 0.78 }).bindPopup(`
      <div>
        <strong>${escapeHtml(pt.nombre)}</strong> (${escapeHtml(pt.tipo)})<br>
        ${pt.zona ? `Zona: ${escapeHtml(pt.zona)}<br>` : ''}
        ${pt.distKm !== null ? `Distancia: ${pt.distKm} km<br>` : ''}
        <button type="button" onclick="alternarParadaRuta('${escapeHtml(pt.id)}')">
          ${seleccionada ? 'Quitar de ruta' : 'Agregar a ruta'}
        </button>
      </div>
    `);
    marker.addTo(MapaRutasState.capaMarcadores);
    bounds.push([pt.lat, pt.lng]);
  });

  if (bounds.length === 1) {
    MapaRutasState.map.setView(bounds[0], 14);
  } else if (bounds.length > 1) {
    MapaRutasState.map.fitBounds(bounds, { padding: [28, 28] });
  }
}

// ============================================================================
// 3. CÁLCULO DE RUTA POR CERCANÍA Y COSTO / GASTO ESTIMADO
// ============================================================================
function calcularRutaSugerida({ vehiculoId = '', costoKmManualUsd = null } = {}) {
  const origen = obtenerUbicacionActivaMediador();
  if (!origen) {
    mostrarNotificacion('Define primero tu Base Fija o activa el GPS Móvil para calcular rutas.', 'warning');
    return null;
  }

  const disponibles = obtenerPuntosOperativosConDistancia();
  let candidatos = MapaRutasState.paradasSeleccionadasIds.length > 0
    ? disponibles.filter((p) => MapaRutasState.paradasSeleccionadasIds.includes(p.id))
    : disponibles;

  if (!candidatos.length) {
    mostrarNotificacion('No hay puntos con coordenadas válidas para armar una ruta.', 'warning');
    return null;
  }

  // Si el plan no habilita rutas avanzadas, limita a un máximo de 3 paradas
  const rutaAvanzada = tienePermisoPlan('rutasOptimizadas');
  if (!rutaAvanzada && candidatos.length > 3) {
    candidatos = candidatos.slice(0, 3);
    mostrarNotificacion('Plan actual limitado a 3 paradas por ruta. Activa Plan Plus para rutas ampliadas.', 'info');
  }

  // Ordenamiento heurístico por cercanía (vecino más cercano desde la posición activa)
  const restantes = [...candidatos];
  const ordenadas = [];
  let actualLat = origen.lat;
  let actualLng = origen.lng;
  let distanciaTotalKm = 0;

  while (restantes.length > 0) {
    let mejorIdx = 0;
    let mejorDist = Infinity;
    for (let i = 0; i < restantes.length; i++) {
      const d = calcularDistanciaKm(actualLat, actualLng, restantes[i].lat, restantes[i].lng);
      const valorDist = d !== null ? d : Infinity;
      if (valorDist < mejorDist) {
        mejorDist = valorDist;
        mejorIdx = i;
      }
    }
    const [elegida] = restantes.splice(mejorIdx, 1);
    const tramoKm = Number.isFinite(mejorDist) ? mejorDist : 0;
    distanciaTotalKm = redondear2(distanciaTotalKm + tramoKm);
    ordenadas.push({
      ...elegida,
      tramoKm,
      distanciaAcumuladaKm: distanciaTotalKm
    });
    actualLat = elegida.lat;
    actualLng = elegida.lng;
  }

  const vehiculo = AppState.vehiculos.find((v) => v.id === vehiculoId) || AppState.vehiculos[0] || null;
  const costoPorKmUsd = costoKmManualUsd !== null && Number(costoKmManualUsd) >= 0
    ? redondear2(costoKmManualUsd)
    : (vehiculo ? redondear2(vehiculo.costoCombustiblePorKmUsd || 0) : 0);

  const gastoEstimadoUsd = redondear2(distanciaTotalKm * costoPorKmUsd);
  const tasaActual = redondear2(AppState.tasaCambio.bcvOficial || 0);
  const gastoEstimadoBs = tasaActual > 0 ? redondear2(gastoEstimadoUsd * tasaActual) : 0;

  const resultado = {
    origen,
    vehiculoNombre: vehiculo ? vehiculo.nombre : 'Sin vehículo asignado',
    costoPorKmUsd,
    paradas: ordenadas,
    distanciaTotalKm,
    gastoEstimadoUsd,
    gastoEstimadoBs
  };

  MapaRutasState.ultimaRutaCalculada = resultado;
  dibujarLineaRutaEnMapa(origen, ordenadas);
  renderizarResultadoRutaUI(resultado);
  return resultado;
}

function dibujarLineaRutaEnMapa(origen, paradasOrdenadas) {
  if (!MapaRutasState.map) return;
  if (MapaRutasState.lineaRuta) {
    MapaRutasState.map.removeLayer(MapaRutasState.lineaRuta);
    MapaRutasState.lineaRuta = null;
  }
  if (!origen || !paradasOrdenadas.length) return;

  const latlngs = [
    [origen.lat, origen.lng],
    ...paradasOrdenadas.map((p) => [p.lat, p.lng])
  ];

  MapaRutasState.lineaRuta = L.polyline(latlngs, { weight: 4, opacity: 0.85 }).addTo(MapaRutasState.map);
  MapaRutasState.map.fitBounds(MapaRutasState.lineaRuta.getBounds(), { padding: [32, 32] });
}

// ============================================================================
// 4. RENDERIZADO DE CONTROLES Y RESULTADO DE RUTA EN UI
// ============================================================================
function renderizarEstadoUbicacionMapaUI() {
  const el = document.getElementById('estado-ubicacion-mediador');
  if (!el) return;
  const activa = obtenerUbicacionActivaMediador();
  if (!activa) {
    el.textContent = 'Ubicación no definida: fija tu Base Fija o activa el GPS Móvil.';
    return;
  }
  el.textContent = `Modo ${activa.modo === 'fija' ? 'Base Fija' : 'GPS Móvil'}: ${activa.etiqueta} (${activa.lat.toFixed(5)}, ${activa.lng.toFixed(5)})`;
}

function renderizarSelectorParadasUI() {
  const cont = document.getElementById('lista-paradas-ruta');
  if (!cont) return;

  const puntos = obtenerPuntosOperativosConDistancia();
  if (!puntos.length) {
    cont.innerHTML = '<p class="estado-vacio">No hay clientes o proveedores con coordenadas registradas.</p>';
    return;
  }

  cont.innerHTML = puntos.map((pt) => {
    const marcada = MapaRutasState.paradasSeleccionadasIds.includes(pt.id);
    return `
      <label class="item-parada-ruta">
        <input type="checkbox" ${marcada ? 'checked' : ''} onchange="alternarParadaRuta('${escapeHtml(pt.id)}')">
        <span><strong>${escapeHtml(pt.nombre)}</strong> (${escapeHtml(pt.tipo)})</span>
        <span>${pt.distKm !== null ? `${pt.distKm} km` : 'Sin distancia'}</span>
      </label>
    `;
  }).join('');
}

function renderizarResultadoRutaUI(resultado) {
  const cont = document.getElementById('resumen-ruta-calculada');
  if (!cont || !resultado) return;

  cont.innerHTML = `
    <div class="resumen-ruta-metricas">
      <div>Distancia total: <strong>${resultado.distanciaTotalKm} km</strong></div>
      <div>Gasto estimado: <strong>${formatearUsd(resultado.gastoEstimadoUsd)}</strong>${resultado.gastoEstimadoBs > 0 ? ` (${formatearBs(resultado.gastoEstimadoBs)})` : ''}</div>
      <div>Vehículo / Tarifa: <strong>${escapeHtml(resultado.vehiculoNombre)}</strong> (${formatearUsd(resultado.costoPorKmUsd)}/km)</div>
    </div>
    <ol class="lista-orden-ruta">
      ${resultado.paradas.map((p, i) => `
        <li>
          <strong>${i + 1}. ${escapeHtml(p.nombre)}</strong> — Tramo: ${p.tramoKm} km (Acum.: ${p.distanciaAcumuladaKm} km)
        </li>
      `).join('')}
    </ol>
  `;
}

function refrescarVistaMapaRutas() {
  renderizarEstadoUbicacionMapaUI();
  renderizarSelectorParadasUI();
  if (MapaRutasState.map) {
    actualizarMarcadoresMapa();
  }
}

document.addEventListener('app:tab-cambiado', (ev) => {
  if (ev.detail && ev.detail.tab === 'mapa') {
    setTimeout(() => {
      inicializarMapaOperativo();
      refrescarVistaMapaRutas();
    }, 60);
  }
});

document.addEventListener('app:datos-actualizados', refrescarVistaMapaRutas);
