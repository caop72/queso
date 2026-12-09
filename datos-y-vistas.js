function eliminarBotonesMasProhibidos() {
  document.getElementById("btn-cmp-add-unidad")?.remove();
  document.getElementById("btn-vta-add-unidad")?.remove();
}

function asegurarCatalogosBase() {
  const s = window.AppState;
  if (!s || typeof s !== "object") return;

  s.pinAcceso = s.pinAcceso || "1234";
  s.tasaCambio = Number(s.tasaCambio) > 0 ? Number(s.tasaCambio) : 48.5;
  s.coords = s.coords || { lat: 9.9115, lng: -67.3536 };

  if (!Array.isArray(s.catalogoMercancia) || s.catalogoMercancia.length === 0) {
    s.catalogoMercancia = [
      {
        nombre: "Queso Duro",
        unidadesCompra: ["Paño"],
        unidadesVenta: ["Paño", "kg detallados"],
        permiteDetallado: true
      },
      {
        nombre: "Queso Blanco Semiduro",
        unidadesCompra: ["Paño", "Caja"],
        unidadesVenta: ["Paño", "kg detallados", "Piezas"],
        permiteDetallado: true
      },
      {
        nombre: "Queso Guayanés",
        unidadesCompra: ["Paño", "Unidad"],
        unidadesVenta: ["Paño", "kg detallados", "Piezas"],
        permiteDetallado: true
      }
    ];
  }

  if (!Array.isArray(s.unidadesCompraCatalogo) || s.unidadesCompraCatalogo.length === 0) {
    s.unidadesCompraCatalogo = ["Paño", "Caja", "Unidad"];
  }

  if (!Array.isArray(s.unidadesVentaCatalogo) || s.unidadesVentaCatalogo.length === 0) {
    s.unidadesVentaCatalogo = ["Paño", "Piezas", "kg detallados", "Cartón", "Unidades"];
  }

  s.proveedores = Array.isArray(s.proveedores) ? s.proveedores : [];
  s.clientes = Array.isArray(s.clientes) ? s.clientes : [];
  s.compras = Array.isArray(s.compras) ? s.compras : [];
  s.ventas = Array.isArray(s.ventas) ? s.ventas : [];
  s.gastos = Array.isArray(s.gastos) ? s.gastos : [];
  s.reclamos = Array.isArray(s.reclamos) ? s.reclamos : [];
  s.vehiculos = Array.isArray(s.vehiculos) ? s.vehiculos : [];
  s.mensajes = Array.isArray(s.mensajes) ? s.mensajes : [];
}

window.obtenerProductosDisponiblesParaCliente = function obtenerProductosDisponiblesParaCliente() {
  const desdeCompras = (AppState.compras || []).map((c) => c.producto).filter(Boolean);
  const desdeCatalogo = getNombresRubrosMercancia();
  return Array.from(new Set([...desdeCompras, ...desdeCatalogo]));
};

function registrarRubroEnCatalogo(nombre, unidadesCompraArr, unidadesVentaArr, permiteDetallado) {
  const limpio = String(nombre || "").trim();
  if (!limpio) return;
  const esQuesoDuro = limpio.toLowerCase() === "queso duro";

  const uCompra = esQuesoDuro
    ? ["Paño"]
    : Array.isArray(unidadesCompraArr) && unidadesCompraArr.length > 0
      ? unidadesCompraArr
      : ["Paño"];

  const uVenta =
    Array.isArray(unidadesVentaArr) && unidadesVentaArr.length > 0
      ? unidadesVentaArr
      : ["Paño", "kg detallados"];

  uCompra.forEach((u) => {
    if (!AppState.unidadesCompraCatalogo.some((x) => x.toLowerCase() === u.toLowerCase())) {
      AppState.unidadesCompraCatalogo.push(u);
    }
  });

  uVenta.forEach((u) => {
    if (!AppState.unidadesVentaCatalogo.some((x) => x.toLowerCase() === u.toLowerCase())) {
      AppState.unidadesVentaCatalogo.push(u);
    }
  });

  const idx = (AppState.catalogoMercancia || []).findIndex(
    (r) => String(r.nombre || "").trim().toLowerCase() === limpio.toLowerCase()
  );

  const nuevoItem = {
    nombre: limpio,
    unidadesCompra: uCompra,
    unidadesVenta: uVenta,
    permiteDetallado: Boolean(permiteDetallado)
  };

  if (idx !== -1) {
    AppState.catalogoMercancia[idx] = nuevoItem;
  } else {
    AppState.catalogoMercancia.push(nuevoItem);
  }

  saveState();
  renderTodo();
}

window.abrirModalNuevoRubro = function abrirModalNuevoRubro() {
  const modal =
    document.getElementById("modal-nuevo-rubro") ||
    document.querySelector('[id*="modal"][id*="rubro"]');

  if (modal) {
    modal.classList.remove("hidden");
    modal.style.display = "flex";
    const inputNombre = modal.querySelector('input[type="text"], input:not([type])');
    if (inputNombre) inputNombre.focus();
    return;
  }

  const nombre = prompt("Nombre del nuevo rubro (ej: Queso de Mano):");
  if (!nombre || !nombre.trim()) return;

  const compraTxt = prompt(
    "Unidades de Compra separadas por coma (ej: Paño, Caja):",
    String(nombre).trim().toLowerCase() === "queso duro" ? "Paño" : "Paño, Caja"
  );
  if (compraTxt === null) return;

  const ventaTxt = prompt(
    "Unidades de Venta separadas por coma (ej: Paño, kg detallados, Piezas):",
    "Paño, kg detallados, Piezas"
  );
  if (ventaTxt === null) return;

  const fracResp = confirm("¿Permitir fraccionamiento / kg detallados?");

  const uCompra = compraTxt
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const uVenta = ventaTxt
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

  registrarRubroEnCatalogo(nombre.trim(), uCompra, uVenta, fracResp);
};

function renderChecklistRubros(containerId, seleccionados = []) {
  const cont = document.getElementById(containerId);
  if (!cont) return;
  cont.innerHTML = "";
  const rubros = getNombresRubrosMercancia();

  rubros.forEach((rubro) => {
    const label = document.createElement("label");
    label.className = "check-pill";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = rubro;
    cb.checked = seleccionados.includes(rubro);

    const span = document.createElement("span");
    span.textContent = rubro;

    label.appendChild(cb);
    label.appendChild(span);
    cont.appendChild(label);
  });
}

window.editarRubroCatalogo = function editarRubroCatalogo(nombreActual) {
  const item = (AppState.catalogoMercancia || []).find(
    (r) => String(r.nombre || "").trim().toLowerCase() === String(nombreActual || "").trim().toLowerCase()
  );
  if (!item) return;

  const esQuesoDuro = String(item.nombre || "").trim().toLowerCase() === "queso duro";
  const uCompraActual = esQuesoDuro ? ["Paño"] : (item.unidadesCompra || ["Paño"]);
  const uVentaActual = item.unidadesVenta || ["Paño", "kg detallados"];

  const nuevoNombre = prompt("Nombre del rubro:", item.nombre);
  if (nuevoNombre === null) return;
  const nombreLimpio = nuevoNombre.trim() || item.nombre;

  const compraTxt = prompt(
    "Unidades de Compra separadas por coma:",
    esQuesoDuro ? "Paño" : uCompraActual.join(", ")
  );
  if (compraTxt === null) return;

  const ventaTxt = prompt(
    "Unidades de Venta separadas por coma:",
    uVentaActual.join(", ")
  );
  if (ventaTxt === null) return;

  const fracResp = confirm("¿Permitir fraccionamiento / kg detallados?");

  const uCompra = esQuesoDuro
    ? ["Paño"]
    : compraTxt.split(",").map((x) => x.trim()).filter(Boolean);
  const uVenta = ventaTxt.split(",").map((x) => x.trim()).filter(Boolean);

  if (nombreLimpio.toLowerCase() !== String(item.nombre || "").trim().toLowerCase()) {
    AppState.catalogoMercancia = AppState.catalogoMercancia.filter(
      (r) => String(r.nombre || "").trim().toLowerCase() !== String(item.nombre || "").trim().toLowerCase()
    );
  }

  registrarRubroEnCatalogo(
    nombreLimpio,
    uCompra.length ? uCompra : ["Paño"],
    uVenta.length ? uVenta : ["Paño", "kg detallados"],
    fracResp
  );
};

window.eliminarRubroCatalogo = function eliminarRubroCatalogo(nombreRubro) {
  const limpio = String(nombreRubro || "").trim();
  if (!limpio) return;
  if (!confirm(`¿Eliminar el rubro "${limpio}" del catálogo?`)) return;

  AppState.catalogoMercancia = (AppState.catalogoMercancia || []).filter(
    (r) => String(r.nombre || "").trim().toLowerCase() !== limpio.toLowerCase()
  );

  saveState();
  renderTodo();
};

window.renderMercancia = function renderMercancia() {
  eliminarBotonesMasProhibidos();
  renderChecklistRubros("prov-productos-checklist");
  renderChecklistRubros("cli-productos-checklist");

  const tbody = document.getElementById("mercancia-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.catalogoMercancia || []).forEach((item) => {
    const esQuesoDuro = String(item.nombre || "").trim().toLowerCase() === "queso duro";
    const uCompra = esQuesoDuro ? ["Paño"] : item.unidadesCompra || ["Paño"];
    const uVenta = item.unidadesVenta || ["Paño", "kg detallados"];
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${item.nombre}</strong></td>
      <td>${uCompra.join(", ")}</td>
      <td>${uVenta.join(", ")}</td>
      <td>${item.permiteDetallado ? "Sí" : "No"}</td>
      <td style="white-space:nowrap;">
        <button type="button" class="btn-secondary-outline btn-edit-rubro">Editar</button>
        <button type="button" class="btn-danger-outline btn-del-rubro">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-edit-rubro")?.addEventListener("click", () => {
      window.editarRubroCatalogo(item.nombre);
    });
    tr.querySelector(".btn-del-rubro")?.addEventListener("click", () => {
      window.eliminarRubroCatalogo(item.nombre);
    });
    tbody.appendChild(tr);
  });
};

window.renderProveedores = function renderProveedores() {
  const tbody = document.getElementById("proveedores-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.proveedores || []).forEach((p) => {
    const prods = Array.isArray(p.productos) && p.productos.length > 0 ? p.productos.join(", ") : "Todos";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${p.nombreTienda}</strong></td>
      <td>${p.telefono || "—"}</td>
      <td>${prods}</td>
      <td>
        <button type="button" class="btn-danger-outline btn-del-prov">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-del-prov")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar proveedor "${p.nombreTienda}"?`)) return;
      AppState.proveedores = AppState.proveedores.filter((x) => x.id !== p.id);
      saveState();
      renderTodo();
    });
    tbody.appendChild(tr);
  });
};

window.renderClientes = function renderClientes() {
  const tbody = document.getElementById("clientes-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.clientes || []).forEach((c) => {
    const prods = Array.isArray(c.productos) && c.productos.length > 0 ? c.productos.join(", ") : "Todos";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${c.nombreApellidos}</strong></td>
      <td>${c.cedula || "—"}</td>
      <td>${c.telefono || "—"}</td>
      <td>${prods}</td>
      <td>
        <button type="button" class="btn-danger-outline btn-del-cli">Eliminar</button>
      </td>
    `;
    tr.querySelector(".btn-del-cli")?.addEventListener("click", () => {
      if (!confirm(`¿Eliminar cliente "${c.nombreApellidos}"?`)) return;
      AppState.clientes = AppState.clientes.filter((x) => x.id !== c.id);
      saveState();
      renderTodo();
    });
    tbody.appendChild(tr);
  });
};

window.renderReclamos = function renderReclamos() {
  const tbody = document.getElementById("reclamos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.reclamos || []).forEach((r) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${r.fecha || "—"}</td>
      <td><strong>${r.clienteNombre || "—"}</strong></td>
      <td>${r.motivo || "—"}</td>
      <td><strong>${fmtUSD(r.monto || 0)}</strong></td>
      <td><span class="semaforo semaforo-amarillo">${r.estado || "Abierto"}</span></td>
    `;
    tbody.appendChild(tr);
  });
};

window.renderVehiculos = function renderVehiculos() {
  const tbody = document.getElementById("vehiculos-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  (AppState.vehiculos || []).forEach((v) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${v.placa || "—"}</strong></td>
      <td>${v.modelo || "—"}</td>
      <td>${v.poliza || "—"}</td>
      <td>${v.vencimiento || "—"}</td>
      <td><span class="semaforo semaforo-verde">${v.estado || "Activo"}</span></td>
    `;
    tbody.appendChild(tr);
  });
};

window.renderChat = function renderChat() {
  const box = document.getElementById("chat-messages");
  if (!box) return;
  box.innerHTML = "";

  (AppState.mensajes || []).forEach((m) => {
    const div = document.createElement("div");
    div.className = `msg-bubble ${m.propio ? "own" : ""}`;
    div.innerHTML =
