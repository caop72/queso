/**
 * CAOP PLUS COMERCIO - FRONTEND TONTO (SOLO VISTA)
 */

const CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbyw4zUU5fWDQHaPwRPcWbK5Y8oxL3KdNozGAYDonHNEoSXnTN_AQVVWVpJhLjwehvbg/exec",
};

let AppState = {
  usuarios: [], mercancia: [], compras: [], ventas: [],
  abonos: [], gastos: [], mermas: [], quejas: [],
  vehiculos: [], incidentes: [], chat: [], config: null
};

// ============================================================================
// 1. CONEXIÓN CON EL BACKEND
// ============================================================================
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
    return { ok: false, error: "Sin conexión al servidor" };
  }
}

async function sincronizarDatos() {
  const res = await apiCall({ accion: 'syncAll' });
  if (res.ok && res.data) {
    AppState = res.data;
    document.getElementById("estado-conexion").textContent = "✅ En línea";
    renderTodo();
  } else {
    document.getElementById("estado-conexion").textContent = "❌ Error de sincronización";
  }
}

// ============================================================================
// 2. RENDERIZADO DE VISTAS
// ============================================================================
function renderTodo() {
  renderMercancia();
  renderProveedores();
}

function renderMercancia() {
  const tbody = document.getElementById("tbody-mercancia");
  if (!tbody) return;
  tbody.innerHTML = "";
  
  if (!AppState.mercancia || AppState.mercancia.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3">No hay mercancía registrada.</td></tr>`;
    return;
  }

  AppState.mercancia.forEach(item => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.nombre || ''}</td>
      <td>${item.unidadesCompra || ''}</td>
      <td>${item.unidadesVenta || ''}</td>
    `;
    tbody.appendChild(tr);
  });
}

function renderProveedores() {
  const tbody = document.getElementById("tbody-proveedores");
  if (!tbody) return;
  tbody.innerHTML = "";

  // Filtramos solo los usuarios que son proveedores
  const proveedores = (AppState.usuarios || []).filter(u => u.rol === 'proveedor');

  if (proveedores.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3">No hay proveedores registrados.</td></tr>`;
    return;
  }

  proveedores.forEach(prov => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${prov.nombre || ''}</td>
      <td>${prov.telefono || ''}</td>
      <td>${prov.rol || ''}</td>
    `;
    tbody.appendChild(tr);
  });
}

// ============================================================================
// 3. MANEJO DE FORMULARIOS (ENVÍO AL BACKEND)
// ============================================================================
function initFormularios() {
  
  // --- FORMULARIO DE COMPRA ---
  document.getElementById("form-compra")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button");
    btn.textContent = "Guardando...";
    btn.disabled = true;

    const payload = {
      accion: "registrarCompra",
      id_usuario: "USR-CAOP-0001", // Luego será dinámico
      datos: {
        producto: document.getElementById("cmp-producto").value,
        cantidad: Number(document.getElementById("cmp-cantidad").value),
        precio_unitario: Number(document.getElementById("cmp-precio").value),
        moneda_original: "USD",
        fecha_hora: new Date().toISOString()
      }
    };

    const res = await apiCall(payload);
    
    if (res.status === 'ok') {
      alert("Compra guardada con éxito");
      e.target.reset();
      sincronizarDatos(); // Refrescar datos
    } else {
      alert("Error: " + (res.error || "Desconocido"));
    }

    btn.textContent = "Guardar Compra";
    btn.disabled = false;
  });

  // --- FORMULARIO DE VENTA ---
  document.getElementById("form-venta")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button");
    btn.textContent = "Guardando...";
    btn.disabled = true;

    const payload = {
      accion: "registrarVentaYDespacho",
      id_usuario: "USR-CAOP-0001",
      datos: {
        producto: document.getElementById("vta-producto").value,
        cantidad: Number(document.getElementById("vta-cantidad").value),
        precio_unitario: Number(document.getElementById("vta-precio").value),
        moneda_original: "USD",
        fecha_hora: new Date().toISOString()
      }
    };

    const res = await apiCall(payload);
    
    if (res.status === 'ok') {
      alert("Venta guardada con éxito");
      e.target.reset();
      sincronizarDatos();
    } else {
      alert("Error: " + (res.error || "Desconocido"));
    }

    btn.textContent = "Guardar Venta";
    btn.disabled = false;
  });

  // --- FORMULARIO DE GASTOS ---
  document.getElementById("form-gasto")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("button");
    btn.textContent = "Guardando...";
    btn.disabled = true;

    const payload = {
      accion: "registrarGasto",
      id_usuario: "USR-CAOP-0001",
      datos: {
        descripcion: document.getElementById("gst-concepto").value,
        monto_original: Number(document.getElementById("gst-monto").value),
        categoria: "operativo",
        moneda_original: "USD",
        fecha_hora: new Date().toISOString()
      }
    };

    const res = await apiCall(payload);
    
    if (res.status === 'ok') {
      alert("Gasto guardado con éxito");
      e.target.reset();
      sincronizarDatos();
    } else {
      alert("Error: " + (res.error || "Desconocido"));
    }

    btn.textContent = "Guardar Gasto";
    btn.disabled = false;
  });
}

// ============================================================================
// 4. NAVEGACIÓN Y ARRANQUE
// ============================================================================
function initNavegacion() {
  const btns = document.querySelectorAll(".nav-btn");
  const vistas = document.querySelectorAll(".vista");

  btns.forEach(btn => {
    btn.addEventListener("click", () => {
      btns.forEach(b => b.classList.remove("active"));
      vistas.forEach(v => v.classList.remove("active"));
      
      btn.classList.add("active");
      const target = document.getElementById(btn.dataset.vista);
      if (target) target.classList.add("active");
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initNavegacion();
  initFormularios();
  sincronizarDatos();
});
