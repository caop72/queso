/**
 * CAOP PLUS COMERCIO - LÓGICA DE VISTAS Y CONEXIÓN
 */

const CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbyw4zUU5fWDQHaPwRPcWbK5Y8oxL3KdNozGAYDonHNEoSXnTN_AQVVWVpJhLjwehvbg/exec",
};

let AppState = {
  usuarios: [], mercancia: [], compras: [], ventas: [], deposito: []
};

// ============================================================================
// CONEXIÓN CON EL BACKEND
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
    // El backend nos devuelve "usuarios". Filtramos proveedores y clientes aquí:
    const usuarios = AppState.usuarios || [];
    AppState.proveedores = usuarios.filter(u => u.rol === 'proveedor');
    AppState.clientes = usuarios.filter(u => u.rol === 'cliente');
    
    document.getElementById("estado-conexion").textContent = "✅ En línea";
    renderTodo();
  } else {
    document.getElementById("estado-conexion").textContent = "❌ Error";
  }
}

// ============================================================================
// RENDERIZADO DE VISTAS
// ============================================================================
function renderTodo() {
  renderMercancia();
  renderProveedores();
  renderClientes();
  renderCompras();
  renderVentas();
  llenarSelects();
}

function renderMercancia() {
  const tbody = document.getElementById("mercancia-tbody");
  if (!tbody) return;
  tbody.innerHTML = (AppState.mercancia || []).map(m => `
    <tr>
      <td>${m.nombre || ''}</td>
      <td>${m.unidadesCompra || ''}</td>
      <td>${m.unidadesVenta || ''}</td>
    </tr>
  `).join('') || '<tr><td colspan="3">Sin mercancía</td></tr>';
}

function renderProveedores() {
  const tbody = document.getElementById("proveedores-tbody");
  if (!tbody) return;
  tbody.innerHTML = (AppState.proveedores || []).map(p => `
    <tr>
      <td>${p.nombre || ''}</td>
      <td>${p.telefono || ''}</td>
      <td><button class="btn-danger">Eliminar</button></td>
    </tr>
  `).join('') || '<tr><td colspan="3">Sin proveedores</td></tr>';
}

function renderClientes() {
  const tbody = document.getElementById("clientes-tbody");
  if (!tbody) return;
  tbody.innerHTML = (AppState.clientes || []).map(c => `
    <tr>
      <td>${c.nombre || ''}</td>
      <td>${c.telefono || ''}</td>
      <td><button class="btn-danger">Eliminar</button></td>
    </tr>
  `).join('') || '<tr><td colspan="3">Sin clientes</td></tr>';
}

function renderCompras() {
  const tbody = document.getElementById("compras-tbody");
  if (!tbody) return;
  tbody.innerHTML = (AppState.compras || []).map(c => `
    <tr>
      <td>${c.nombre_proveedor || ''}</td>
      <td>${c.producto || ''}</td>
      <td>${c.cantidad} / $${c.monto_usd || 0}</td>
    </tr>
  `).join('') || '<tr><td colspan="3">Sin compras registradas</td></tr>';
}

function renderVentas() {
  const tbody = document.getElementById("ventas-tbody");
  if (!tbody) return;
  tbody.innerHTML = (AppState.ventas || []).map(v => `
    <tr>
      <td>${v.nombre_cliente || ''}</td>
      <td>${v.producto || ''}</td>
      <td>${v.cantidad} / $${v.monto_usd || 0}</td>
    </tr>
  `).join('') || '<tr><td colspan="3">Sin ventas registradas</td></tr>';
}

function llenarSelects() {
  const provSelect = document.getElementById("cmp-proveedor");
  const prodSelect = document.getElementById("cmp-producto");
  const cliSelect = document.getElementById("vta-cliente");
  const prodVentaSelect = document.getElementById("vta-producto");

  if (provSelect) {
    provSelect.innerHTML = '<option value="">Seleccione Proveedor</option>' + 
      (AppState.proveedores || []).map(p => `<option value="${p.id_usuario}">${p.nombre}</option>`).join('');
  }
  if (cliSelect) {
    cliSelect.innerHTML = '<option value="">Seleccione Cliente</option>' + 
      (AppState.clientes || []).map(c => `<option value="${c.id_usuario}">${c.nombre}</option>`).join('');
  }
  if (prodSelect && prodVentaSelect) {
    const opciones = '<option value="">Seleccione Producto</option>' + 
      (AppState.mercancia || []).map(m => `<option value="${m.nombre}">${m.nombre}</option>`).join('');
    prodSelect.innerHTML = opciones;
    prodVentaSelect.innerHTML = opciones;
  }
}

// ============================================================================
// ENVÍO DE FORMULARIOS
// ============================================================================
function initFormularios() {
  document.getElementById("form-compra")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const provId = document.getElementById("cmp-proveedor").value;
    const provNombre = AppState.proveedores.find(p => p.id_usuario === provId)?.nombre || '';
    
    const payload = {
      accion: "registrarCompra",
      id_usuario: "USR-CAOP-0001",
      datos: {
        id_proveedor: provId,
        nombre_proveedor: provNombre,
        producto: document.getElementById("cmp-producto").value,
        cantidad: Number(document.getElementById("cmp-cantidad").value),
        monto_original: Number(document.getElementById("cmp-precio").value),
        moneda_original: "USD",
        fecha_hora: new Date().toISOString()
      }
    };

    const btn = e.target.querySelector("button");
    btn.textContent = "Guardando...";
    
    const res = await apiCall(payload);
    if (res.status === 'ok') {
      alert("Compra exitosa");
      e.target.reset();
      sincronizarDatos();
    } else {
      alert("Error: " + res.error);
    }
    btn.textContent = "Guardar Compra";
  });

  document.getElementById("form-venta")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cliId = document.getElementById("vta-cliente").value;
    const cliNombre = AppState.clientes.find(c => c.id_usuario === cliId)?.nombre || '';

    const payload = {
      accion: "registrarVentaYDespacho",
      id_usuario: "USR-CAOP-0001",
      datos: {
        id_cliente: cliId,
        nombre_cliente: cliNombre,
        producto: document.getElementById("vta-producto").value,
        cantidad: Number(document.getElementById("vta-cantidad").value),
        monto_original: Number(document.getElementById("vta-precio").value),
        moneda_original: "USD",
        fecha_hora: new Date().toISOString()
      }
    };

    const btn = e.target.querySelector("button");
    btn.textContent = "Guardando...";

    const res = await apiCall(payload);
    if (res.status === 'ok') {
      alert("Venta exitosa");
      e.target.reset();
      sincronizarDatos();
    } else {
      alert("Error: " + res.error);
    }
    btn.textContent = "Guardar Venta";
  });
}

// ============================================================================
// NAVEGACIÓN
// ============================================================================
function initNavegacion() {
  const btns = document.querySelectorAll(".nav-btn");
  const vistas = document.querySelectorAll(".vista");
  const titulo = document.getElementById("topbar-titulo-vista");

  btns.forEach(btn => {
    btn.addEventListener("click", () => {
      btns.forEach(b => b.classList.remove("active"));
      vistas.forEach(v => v.classList.remove("active"));
      
      btn.classList.add("active");
      const targetId = btn.getAttribute("data-vista");
      const target = document.getElementById(targetId);
      if (target) target.classList.add("active");
      if (titulo) titulo.textContent = btn.textContent.trim();
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initNavegacion();
  initFormularios();
  sincronizarDatos();
});
