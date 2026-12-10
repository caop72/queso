/**
 * CAOP PLUS COMERCIO - FRONTEND TONTO (SOLO VISTA)
 */

const CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbyw4zUU5fWDQHaPwRPcWbK5Y8oxL3KdNozGAYDonHNEoSXnTN_AQVVWVpJhLjwehvbg/exec",
  STORAGE_KEY: "CAOP_PLUS_COMERCIO_STATE_V1"
};

let AppState = {
  usuarios: [], mercancia: [], compras: [], ventas: [],
  abonos: [], gastos: [], mermas: [], quejas: [],
  vehiculos: [], incidentes: [], chat: [],
  config: null, tasa_actual: 1
};

async function apiCall(payload) {
  try {
    const resp = await fetch(CONFIG.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    return await resp.json();
  } catch (error) {
    console.error("Error de conexión:", error);
    return { ok: false, error: "Sin conexión" };
  }
}

// El backend manda los datos, el frontend solo los guarda
async function sincronizarDatos() {
  const res = await apiCall({ accion: 'syncAll' });
  if (res.ok && res.data) {
    AppState = { ...AppState, ...res.data };
    console.log("Datos sincronizados:", AppState);
    renderTodo();
  }
}

function renderTodo() {
  // Aquí iremos pintando las tablas poco a poco
  console.log("Renderizando UI...");
}

document.addEventListener("DOMContentLoaded", () => {
  sincronizarDatos();
});
