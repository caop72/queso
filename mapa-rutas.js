let mapaGuarico = null;
let capaMarcadores = null;
let lineaRuta = null;

function getCoordsActuales() {
  const c = AppState?.coords || AppState?.gps || {};
  return {
    lat: typeof c.lat === "number" ? c.lat : 8.9114,
    lng: typeof c.lng === "number" ? c.lng : -67.3589
  };
}

function calcularDistanciaKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLng = toRad(Number(lng2) - Number(lng1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(Number(lat1))) *
      Math.cos(toRad(Number(lat2))) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function obtenerPuntosOperativos() {
  const puntos = [];

  (AppState.proveedores || []).forEach((p) => {
    if (typeof p.lat === "number" && typeof p.lng === "number") {
      puntos.push({
        id: p.id,
        nombre: p.nombreTienda || "Proveedor",
        rol: "proveedor",
        tipoEtiqueta: "Proveedor",
        telefono: p.telefono || "",
        lat: p.lat,
        lng: p.lng,
        referencia: p.ubicacion || ""
      });
    }
  });

  (AppState.clientes || []).forEach((c) => {
    if (typeof c.lat === "number" && typeof c.lng === "number") {
      puntos.push({
        id: c.id,
        nombre: c.nombreApellidos || "Cliente",
        rol: "cliente",
        tipoEtiqueta: "Cliente",
        telefono: c.telefono || "",
        lat: c.lat,
        lng: c.lng,
        referencia: c.ubicacion || ""
      });
    }
  });

  return puntos;
}

function calcularRutaSugerida() {
  const origen = getCoordsActuales();
  const pendientes = [...obtenerPuntosOperativos()];
  const rutaOrdenada = [];

  let actualLat = origen.lat;
  let actualLng = origen.lng;

  while (pendientes.length > 0) {
    let mejorIdx = 0;
    let menorDist = calcularDistanciaKm(
      actualLat,
      actualLng,
      pendientes[0].lat,
      pendientes[0].lng
    );

    for (let i = 1; i < pendientes.length; i++) {
      const d = calcularDistanciaKm(
        actualLat,
        actualLng,
        pendientes[i].lat,
        pendientes[i].lng
      );
      if (d < menorDist) {
        menorDist = d;
        mejorIdx = i;
      }
    }

    const elegido = pendientes.splice(mejorIdx, 1)[0];
    rutaOrdenada.push({
      ...elegido,
      distanciaKm: Number(menorDist.toFixed(1))
    });
    actualLat = elegido.lat;
    actualLng = elegido.lng;
  }

  return rutaOrdenada;
}

function initMapa() {
  const mapEl = document.getElementById("mapa-guarico");
  if (!mapEl || typeof L === "undefined") return;

  const coords = getCoordsActuales();

  if (!mapaGuarico) {
    mapaGuarico = L.map("mapa-guarico").setView([coords.lat, coords.lng], 9);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "&copy; OpenStreetMap"
    }).addTo(mapaGuarico);

    capaMarcadores = L.layerGroup().addTo(mapaGuarico);
  }

  renderMapa();
}

function renderMapa() {
  const textoRuta = document.getElementById("ruta-sugerida-texto");
  const ruta = calcularRutaSugerida();

  if (textoRuta) {
    if (ruta.length === 0) {
      textoRuta.textContent =
        "Sin proveedores o clientes con coordenadas registradas aún.";
    } else {
      const pasos = ruta
        .slice(0, 5)
        .map((p, idx) => `${idx + 1}. ${p.nombre} (${p.tipoEtiqueta}, ~${p.distanciaKm} km)`)
        .join(" → ");
      textoRuta.textContent = `Ruta sugerida por cercanía: ${pasos}`;
    }
  }

  if (!mapaGuarico || !capaMarcadores) return;

  capaMarcadores.clearLayers();
  if (lineaRuta) {
    mapaGuarico.removeLayer(lineaRuta);
    lineaRuta = null;
  }

  const actual = getCoordsActuales();

  L.circleMarker([actual.lat, actual.lng], {
    radius: 9,
    color: "#141414",
    weight: 2,
    fillColor: "#ffd400",
    fillOpacity: 1
  })
    .bindPopup("<strong>Punto de partida</strong>")
    .addTo(capaMarcadores);

  const coordsRuta = [[actual.lat, actual.lng]];

  ruta.forEach((p, index) => {
    const esProveedor = p.rol === "proveedor";
    const colorFill = esProveedor ? "#067647" : "#b54708";

    L.circleMarker([p.lat, p.lng], {
      radius: 8,
      color: "#141414",
      weight: 2,
      fillColor: colorFill,
      fillOpacity: 0.9
    })
      .bindPopup(
        `<strong>#${index + 1} ${p.nombre}</strong><br>` +
          `Tipo: ${p.tipoEtiqueta}<br>` +
          (p.telefono ? `Tel: ${p.telefono}<br>` : "") +
          (p.referencia ? `Ref: ${p.referencia}<br>` : "") +
          `Distancia tramo: ~${p.distanciaKm} km`
      )
      .addTo(capaMarcadores);

    coordsRuta.push([p.lat, p.lng]);
  });

  if (coordsRuta.length > 1) {
    lineaRuta = L.polyline(coordsRuta, {
      color: "#141414",
      weight: 3,
      dashArray: "6, 6"
    }).addTo(mapaGuarico);
  }
}

function redibujarMapa() {
  initMapa();
  if (mapaGuarico) {
    mapaGuarico.invalidateSize();
    renderMapa();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initMapa();

  document.getElementById("btn-centrar-gps")?.addEventListener("click", () => {
    initMapa();
    const coords = getCoordsActuales();
    if (mapaGuarico) {
      mapaGuarico.setView([coords.lat, coords.lng], 12);
      mapaGuarico.invalidateSize();
    }
  });
});
