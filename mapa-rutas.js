let mapaLeaflet = null;
let capaMarcadores = null;
let filtroMapaActual = "todos"; // 'todos' | 'productor' | 'comprador'

function initMapa() {
  const container = document.getElementById("map-canvas");
  if (!container || typeof L === "undefined") return;

  mapaLeaflet = L.map("map-canvas", {
    zoomControl: true
  }).setView([AppState.gps.lat || 8.9114, AppState.gps.lng || -67.3589], 8);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "© OpenStreetMap"
  }).addTo(mapaLeaflet);

  capaMarcadores = L.layerGroup().addTo(mapaLeaflet);

  document.getElementById("btn-map-todos")?.addEventListener("click", () => {
    filtroMapaActual = "todos";
    renderMapa();
  });

  document.getElementById("btn-map-proveedores")?.addEventListener("click", () => {
    filtroMapaActual = "productor";
    renderMapa();
  });

  document.getElementById("btn-map-compradores")?.addEventListener("click", () => {
    filtroMapaActual = "comprador";
    renderMapa();
  });
}

function redibujarMapa() {
  if (!mapaLeaflet) initMapa();
  if (mapaLeaflet) {
    mapaLeaflet.invalidateSize();
    renderMapa();
  }
}

function renderMapa() {
  if (!mapaLeaflet || !capaMarcadores) return;
  capaMarcadores.clearLayers();

  const bounds = [];

  AppState.personas.forEach((p, index) => {
    if (filtroMapaActual !== "todos" && p.rol !== filtroMapaActual) return;

    const lat = Number(p.lat || 8.9114 + (index % 5) * 0.14);
    const lng = Number(p.lng || -67.3589 + (index % 4) * 0.18);
    const met = calcularMetricasContraparte(p);

    const colorCirculo = p.rol === "productor" ? "#067647" : "#155eef";
    const marker = L.circleMarker([lat, lng], {
      radius: 11,
      fillColor: colorCirculo,
      color: "#101828",
      weight: 2,
      opacity: 1,
      fillOpacity: 0.85
    }).addTo(capaMarcadores);

    marker.bindPopup(
      `<strong>${p.nombre}</strong><br>` +
      `Tipo: ${p.rol === "productor" ? "Proveedor (Productor)" : "Comprador"}<br>` +
      `Zona: ${p.zonaAuto || AppState.gps.zona}<br>` +
      `Frecuencia: ${met.etiqueta}`
    );

    bounds.push([lat, lng]);
  });

  if (bounds.length > 0) {
    mapaLeaflet.fitBounds(bounds, { padding: [30, 30], maxZoom: 12 });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setTimeout(initMapa, 200);
});
