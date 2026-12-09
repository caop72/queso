let mapaInstancia = null;
let capaMarcadores = null;
let capaRuta = null;

function initMapaGuarico() {
  const contenedor = document.getElementById("mapa-guarico");
  if (!contenedor || typeof L === "undefined") return;
  if (mapaInstancia) return;

  const centro = [
    AppState.coords?.lat || CONFIG.DEFAULT_COORDS.lat,
    AppState.coords?.lng || CONFIG.DEFAULT_COORDS.lng
  ];

  mapaInstancia = L.map("mapa-guarico").setView(centro, 13);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap",
    maxZoom: 19
  }).addTo(mapaInstancia);

  capaMarcadores = L.layerGroup().addTo(mapaInstancia);
  capaRuta = L.layerGroup().addTo(mapaInstancia);

  document.getElementById("btn-centrar-gps")?.addEventListener("click", () => {
    const actual = [
      AppState.coords?.lat || CONFIG.DEFAULT_COORDS.lat,
      AppState.coords?.lng || CONFIG.DEFAULT_COORDS.lng
    ];
    mapaInstancia.setView(actual, 14);
  });
}

function distanciaAprox(a, b) {
  const dLat = (a.lat - b.lat) * 111;
  const dLng = (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

function construirPuntosRuta() {
  const origen = {
    nombre: "Mediador (Base / GPS)",
    tipo: "base",
    lat: AppState.coords?.lat || CONFIG.DEFAULT_COORDS.lat,
    lng: AppState.coords?.lng || CONFIG.DEFAULT_COORDS.lng
  };

  const paradas = [];

  AppState.proveedores.forEach((p, i) => {
    if (typeof p.lat === "number" && typeof p.lng === "number") {
      paradas.push({
        nombre: `Proveedor: ${p.nombreTienda}`,
        tipo: "proveedor",
        lat: p.lat,
        lng: p.lng
      });
    } else {
      paradas.push({
        nombre: `Proveedor: ${p.nombreTienda}`,
        tipo: "proveedor",
        lat: origen.lat + 0.004 * (i + 1),
        lng: origen.lng - 0.003 * (i + 1)
      });
    }
  });

  AppState.clientes.forEach((c, i) => {
    if (typeof c.lat === "number" && typeof c.lng === "number") {
      paradas.push({
        nombre: `Cliente: ${c.nombreApellidos}`,
        tipo: "cliente",
        lat: c.lat,
        lng: c.lng
      });
    } else {
      paradas.push({
        nombre: `Cliente: ${c.nombreApellidos}`,
        tipo: "cliente",
        lat: origen.lat - 0.0035 * (i + 1),
        lng: origen.lng + 0.004 * (i + 1)
      });
    }
  });

  const ordenadas = [];
  const pendientes = [...paradas];
  let actual = origen;

  while (pendientes.length > 0) {
    pendientes.sort((x, y) => distanciaAprox(actual, x) - distanciaAprox(actual, y));
    const siguiente = pendientes.shift();
    ordenadas.push(siguiente);
    actual = siguiente;
  }

  return [origen, ...ordenadas];
}

function refrescarMapa() {
  initMapaGuarico();
  if (!mapaInstancia || !capaMarcadores || !capaRuta) return;

  mapaInstancia.invalidateSize();
  capaMarcadores.clearLayers();
  capaRuta.clearLayers();

  const puntos = construirPuntosRuta();
  const textoRuta = document.getElementById("ruta-sugerida-texto");

  if (puntos.length <= 1) {
    L.circleMarker([puntos[0].lat, puntos[0].lng], {
      radius: 8,
      color: "#111827",
      fillColor: "#eab308",
      fillOpacity: 1
    })
      .bindPopup(puntos[0].nombre)
      .addTo(capaMarcadores);

    if (textoRuta) {
      textoRuta.textContent = "Registra proveedores y clientes para trazar ruta sugerida.";
    }
    return;
  }

  puntos.forEach((pt, idx) => {
    const esBase = pt.tipo === "base";
    const esProv = pt.tipo === "proveedor";
    const colorFill = esBase ? "#111827" : esProv ? "#eab308" : "#15803d";

    L.circleMarker([pt.lat, pt.lng], {
      radius: esBase ? 9 : 7,
      color: "#ffffff",
      weight: 2,
      fillColor: colorFill,
      fillOpacity: 0.95
    })
      .bindPopup(`<strong>${idx === 0 ? "Inicio" : `Parada ${idx}`}</strong><br>${pt.nombre}`)
      .addTo(capaMarcadores);
  });

  const latlngs = puntos.map((p) => [p.lat, p.lng]);
  L.polyline(latlngs, {
    color: "#1f2937",
    weight: 3,
    dashArray: "6, 6"
  }).addTo(capaRuta);

  mapaInstancia.fitBounds(latlngs, { padding: [30, 30] });

  if (textoRuta) {
    textoRuta.textContent = `Ruta sugerida (${puntos.length - 1} paradas): ${puntos
      .map((p) => p.nombre)
      .join(" → ")}`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initMapaGuarico();
});
