/**
 * ============================================================================
 * SISTEMA DE GESTIÓN PARA MEDIADOR DE QUESO ARTESANAL (GUÁRICO)
 * ARCHIVO 5: mapa-rutas.js (Mapa Comercial, Ubicación Actual y Rutas)
 * ============================================================================
 */

const EstadoMapaRutas = {
  mapa: null,
  capaMarcadores: null,
  lineaRuta: null,
  ubicacionActual: null, // { lat, lng }
  puntosCargados: []
};

document.addEventListener('DOMContentLoaded', () => {
  configurarControlesMapaRutas();
});

function configurarControlesMapaRutas() {
  const btnUbicarme = document.getElementById('btn-ubicarme-ruta');
  const btnCalcularRuta = document.getElementById('btn-calcular-ruta');

  if (btnUbicarme) {
    btnUbicarme.addEventListener('click', () => obtenerUbicacionActualMapa());
  }

  if (btnCalcularRuta) {
    btnCalcularRuta.addEventListener('click', () => sugerirOrdenDeRuta());
  }
}

function inicializarORefrescarMapa(usuarios = []) {
  const contenedor = document.getElementById('mapa-comercial');
  if (!contenedor || typeof L === 'undefined') return;

  // Centro predeterminado en el corazón de Guárico (Valle de la Pascua / Llanos)
  const centroInicial = EstadoMapaRutas.ubicacionActual
    ? [EstadoMapaRutas.ubicacionActual.lat, EstadoMapaRutas.ubicacionActual.lng]
    : [9.216, -66.007];

  if (!EstadoMapaRutas.mapa) {
    EstadoMapaRutas.mapa = L.map('mapa-comercial').setView(centroInicial, 8);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18
    }).addTo(EstadoMapaRutas.mapa);
    EstadoMapaRutas.capaMarcadores = L.layerGroup().addTo(EstadoMapaRutas.mapa);
  } else {
    setTimeout(() => EstadoMapaRutas.mapa.invalidateSize(), 120);
  }

  dibujarMarcadoresComerciales(usuarios);
}

function dibujarMarcadoresComerciales(usuarios = []) {
  if (!EstadoMapaRutas.capaMarcadores) return;
  EstadoMapaRutas.capaMarcadores.clearLayers();

  const puntosValidos = [];

  if (EstadoMapaRutas.ubicacionActual) {
    const { lat, lng } = EstadoMapaRutas.ubicacionActual;
    L.circleMarker([lat, lng], {
      radius: 10,
      color: '#141414',
      weight: 3,
      fillColor: '#FFD400',
      fillOpacity: 1
    })
      .bindPopup('<strong>Tu Ubicación Actual</strong>')
      .addTo(EstadoMapaRutas.capaMarcadores);
    puntosValidos.push([lat, lng]);
  }

  const contrapartes = (Array.isArray(usuarios) ? usuarios : []).filter((u) => {
    const lat = Number(u.lat);
    const lng = Number(u.lng);
    return !isNaN(lat) && !isNaN(lng) && u.lat !== '' && u.lng !== '' && u.rol !== 'mediador';
  });

  EstadoMapaRutas.puntosCargados = contrapartes.map((u) => ({
    id_usuario: u.id_usuario,
    nombre: u.nombre,
    rol: u.rol,
    zona: u.zona || 'Guárico',
    lat: Number(u.lat),
    lng: Number(u.lng),
    dias_habituales: u.dias_habituales || 'Por definir',
    frecuencia_historica_dias: Number(u.frecuencia_dias) || 7
  }));

  EstadoMapaRutas.puntosCargados.forEach((p) => {
    const esProductor = p.rol === 'productor';
    const marker = L.circleMarker([p.lat, p.lng], {
      radius: 8,
      color: '#141414',
      weight: 2,
      fillColor: esProductor ? '#137333' : '#0B57D0',
      fillOpacity: 0.9
    });

    const freqSugerida = calcularFrecuenciaSugeridaDias(p);
    marker.bindPopup(`
      <strong>${p.nombre}</strong> (${p.rol})<br/>
      Zona: ${p.zona}<br/>
      Días: ${p.dias_habituales}<br/>
      Frecuencia histórica: cada ${p.frecuencia_historica_dias} días<br/>
      Frecuencia sugerida: cada ${freqSugerida} días
    `);

    marker.addTo(EstadoMapaRutas.capaMarcadores);
    puntosValidos.push([p.lat, p.lng]);
  });

  if (puntosValidos.length > 0 && EstadoMapaRutas.mapa) {
    const bounds = L.latLngBounds(puntosValidos);
    EstadoMapaRutas.mapa.fitBounds(bounds.pad(0.18));
  }
}

function obtenerUbicacionActualMapa() {
  const lista = document.getElementById('sugerencia-ruta-lista');
  if (!navigator.geolocation) {
    if (lista) lista.innerHTML = '<p>Este navegador no soporta geolocalización.</p>';
    return;
  }

  if (lista) lista.innerHTML = '<p>Obteniendo tu ubicación actual...</p>';

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      EstadoMapaRutas.ubicacionActual = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6))
      };
      dibujarMarcadoresComerciales(EstadoApp.usuariosCache);
      if (EstadoMapaRutas.mapa) {
        EstadoMapaRutas.mapa.setView([EstadoMapaRutas.ubicacionActual.lat, EstadoMapaRutas.ubicacionActual.lng], 11);
      }
      sugerirOrdenDeRuta();
    },
    (err) => {
      if (lista) {
        lista.innerHTML = `<p class="badge badge-rojo">No se pudo leer la ubicación (${err.message}).</p>`;
      }
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function calcularFrecuenciaSugeridaDias(punto) {
  const historica = Number(punto.frecuencia_historica_dias) || 7;
  // Si el inventario disponible es bajo, conviene visitar productores con mayor frecuencia
  const stockTotal = (EstadoApp.dashboardCache && EstadoApp.dashboardCache.kilos_disponibles_total) || 0;
  if (punto.rol === 'productor' && stockTotal < 40) {
    return Math.max(2, Math.round(historica * 0.75));
  }
  return historica;
}

function sugerirOrdenDeRuta() {
  const listaCont = document.getElementById('sugerencia-ruta-lista');
  if (!listaCont) return;

  if (!EstadoMapaRutas.puntosCargados || EstadoMapaRutas.puntosCargados.length === 0) {
    listaCont.innerHTML = `
      <div class="item-tarjeta">
        <strong>Sin coordenadas registradas aún</strong>
        <p>Agrega o edita productores y compradores con latitud y longitud para calcular el orden de ruta y comparar periodicidad histórica vs. sugerida.</p>
      </div>
    `;
    return;
  }

  let origen = EstadoMapaRutas.ubicacionActual;
  if (!origen) {
    // Si no se activó GPS aún, tomar el primer punto como referencia inicial
    origen = {
      lat: EstadoMapaRutas.puntosCargados[0].lat,
      lng: EstadoMapaRutas.puntosCargados[0].lng
    };
  }

  // Algoritmo de vecino más cercano desde la ubicación actual para minimizar recorrido
  const pendientes = EstadoMapaRutas.puntosCargados.map((p) => ({ ...p }));
  const rutaOrdenada = [];
  let actualLat = origen.lat;
  let actualLng = origen.lng;

  while (pendientes.length > 0) {
    let mejorIdx = 0;
    let menorDist = Infinity;

    pendientes.forEach((p, idx) => {
      const dist = calcularDistanciaKm(actualLat, actualLng, p.lat, p.lng);
      if (dist < menorDist) {
        menorDist = dist;
        mejorIdx = idx;
      }
    });

    const elegido = pendientes.splice(mejorIdx, 1)[0];
    elegido.distancia_km = Number(menorDist.toFixed(1));
    elegido.frecuencia_sugerida_dias = calcularFrecuenciaSugeridaDias(elegido);
    rutaOrdenada.push(elegido);
    actualLat = elegido.lat;
    actualLng = elegido.lng;
  }

  // Dibujar línea de ruta en el mapa
  if (EstadoMapaRutas.mapa) {
    if (EstadoMapaRutas.lineaRuta) {
      EstadoMapaRutas.mapa.removeLayer(EstadoMapaRutas.lineaRuta);
    }
    const coordsRuta = EstadoMapaRutas.ubicacionActual
      ? [[origen.lat, origen.lng], ...rutaOrdenada.map((r) => [r.lat, r.lng])]
      : rutaOrdenada.map((r) => [r.lat, r.lng]);

    EstadoMapaRutas.lineaRuta = L.polyline(coordsRuta, {
      color: '#141414',
      weight: 4,
      dashArray: '8, 6'
    }).addTo(EstadoMapaRutas.mapa);
  }

  listaCont.innerHTML = rutaOrdenada.map((parada, idx) => `
    <article class="item-tarjeta">
      <div class="item-cabecera">
        <strong>Parada ${idx + 1}: ${parada.nombre} (${parada.rol})</strong>
        <span class="badge badge-amarillo">~${parada.distancia_km} km</span>
      </div>
      <p>Zona: <strong>${parada.zona}</strong> · Días habituales: ${parada.dias_habituales}</p>
      <p>
        <small>
          Periodicidad: <strong>Histórica cada ${parada.frecuencia_historica_dias} días</strong> vs.
          <strong>Sugerida cada ${parada.frecuencia_sugerida_dias} días</strong>
        </small>
      </p>
    </article>
  `).join('');
}
