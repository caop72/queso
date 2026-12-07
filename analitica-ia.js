let chartConsolidado = null;
let chartTimeline = null;

// CHAT PRIVADO CON DESPLEGABLE DE PROVEEDOR / COMPRADOR
function renderChatSelect() {
  const select = document.getElementById("chat-contacto-select");
  if (!select) return;

  const valorPrevio = select.value;
  select.innerHTML = "";

  if (AppState.personas.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Registre personas en el padrón para chatear";
    select.appendChild(opt);
    return;
  }

  AppState.personas.forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = `${p.nombre} — ${p.rol === "productor" ? "Proveedor" : "Comprador"}`;
    select.appendChild(opt);
  });

  if (valorPrevio && AppState.personas.some((p) => p.id === valorPrevio)) {
    select.value = valorPrevio;
  }

  actualizarMetaChat();
}

function actualizarMetaChat() {
  const id = document.getElementById("chat-contacto-select")?.value;
  const meta = document.getElementById("chat-contacto-meta");
  const p = AppState.personas.find((x) => x.id === id);
  if (!meta) return;
  if (!p) {
    meta.textContent = "";
    return;
  }
  const met = calcularMetricasContraparte(p);
  meta.textContent = `${p.rol === "productor" ? "Proveedor" : "Comprador"} · ${p.zonaAuto || AppState.gps.zona} · ${met.etiqueta}`;
}

function renderMensajesChat() {
  const contactoId = document.getElementById("chat-contacto-select")?.value;
  const box = document.getElementById("chat-messages");
  if (!box) return;
  box.innerHTML = "";

  const msgs = AppState.mensajes.filter((m) => m.contactoId === contactoId);
  if (msgs.length === 0) {
    box.innerHTML = `<p class="helper-text">Sin mensajes con este contacto aún. Acuerde disponibilidad, pedidos o entregas aquí.</p>`;
    return;
  }

  msgs.forEach((m) => {
    const div = document.createElement("div");
    div.className = "msg-bubble own";
    div.innerHTML = `<div>${m.texto}</div><small>${m.hora}</small>`;
    box.appendChild(div);
  });

  box.scrollTop = box.scrollHeight;
}

function initChatEvents() {
  document.getElementById("chat-contacto-select")?.addEventListener("change", () => {
    actualizarMetaChat();
    renderMensajesChat();
  });

  document.getElementById("form-chat")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const contactoId = document.getElementById("chat-contacto-select")?.value;
    const input = document.getElementById("chat-input");
    const texto = input.value.trim();
    if (!contactoId || !texto) return;

    const msg = {
      id: uid("msg"),
      contactoId,
      texto,
      hora: new Date().toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" })
    };

    AppState.mensajes.push(msg);
    input.value = "";
    saveState();
    renderMensajesChat();
    apiCall({ action: "saveMensaje", msg });
  });
}

// RECLAMOS CON CONTROL AEROPORTUARIO, VINCULACIÓN DIRECTA Y GRÁFICOS
function abrirReclamoRapido(refTipo, refId, etiquetaOperacion) {
  document.getElementById("rapido-ref-tipo").value = refTipo;
  document.getElementById("rapido-ref-id").value = refId;
  document.getElementById("rapido-ref-label").textContent = `Operación: ${etiquetaOperacion}`;
  document.getElementById("modal-reclamo-rapido").classList.remove("hidden");
}

function poblarSelectOrigenReclamo() {
  const sel = document.getElementById("reclamo-origen");
  if (!sel) return;
  sel.innerHTML = "";

  AppState.compras.forEach((c) => {
    const opt = document.createElement("option");
    opt.value = `compra:${c.id}`;
    opt.textContent = `Compra (${c.fecha}) — ${c.contraparteNombre} (${fmtMoney(c.total)})`;
    sel.appendChild(opt);
  });

  AppState.ventas.forEach((v) => {
    const opt = document.createElement("option");
    opt.value = `venta:${v.id}`;
    opt.textContent = `Orden ${v.ordenDespacho} (${v.fecha}) — ${v.contraparteNombre} (${fmtMoney(v.total)})`;
    sel.appendChild(opt);
  });
}

function initReclamosEvents() {
  document.getElementById("btn-reclamo-add-peso")?.addEventListener("click", () => {
    const inp = document.getElementById("reclamo-peso-input");
    const val = parseFloat(inp.value);
    if (!isNaN(val) && val > 0) {
      OperacionDraft.reclamoPesos.push(val);
      inp.value = "";
      renderChipsReclamo();
    }
  });

  document.getElementById("btn-reclamo-clear-pesos")?.addEventListener("click", () => {
    OperacionDraft.reclamoPesos = [];
    renderChipsReclamo();
  });

  document.getElementById("form-reclamo")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const origenVal = document.getElementById("reclamo-origen")?.value || "compra:general";
    const [tipo, refId] = origenVal.split(":");
    const motivo = document.getElementById("reclamo-motivo").value.trim();
    const monto = Number(document.getElementById("reclamo-monto").value || 0);
    const kgAfectados = OperacionDraft.reclamoPesos.reduce((a, b) => a + b, 0);

    const rec = {
      id: uid("rec"),
      fecha: hoyISO(),
      tipo: tipo || "compra",
      refId: refId || "",
      motivo,
      monto,
      kgAfectados,
      piezasCount: OperacionDraft.reclamoPesos.length
    };

    AppState.reclamos.unshift(rec);
    OperacionDraft.reclamoPesos = [];
    renderChipsReclamo();
    e.target.reset();
    saveState();
    renderReclamos();
    renderGraficosReclamos();
    apiCall({ action: "saveReclamo", rec });
  });

  document.getElementById("btn-close-modal-reclamo")?.addEventListener("click", () => {
    document.getElementById("modal-reclamo-rapido").classList.add("hidden");
  });

  document.getElementById("form-reclamo-rapido")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const refTipo = document.getElementById("rapido-ref-tipo").value;
    const refId = document.getElementById("rapido-ref-id").value;
    const motivo = document.getElementById("rapido-motivo").value.trim();
    const kg = Number(document.getElementById("rapido-kg").value || 0);
    const monto = Number(document.getElementById("rapido-monto").value || 0);

    const rec = {
      id: uid("rec"),
      fecha: hoyISO(),
      tipo: refTipo,
      refId,
      motivo,
      monto,
      kgAfectados: kg,
      piezasCount: kg > 0 ? 1 : 0
    };

    AppState.reclamos.unshift(rec);
    document.getElementById("modal-reclamo-rapido").classList.add("hidden");
    e.target.reset();
    saveState();
    renderReclamos();
    renderGraficosReclamos();
  });

  document.getElementById("btn-aplicar-filtro-reclamos")?.addEventListener("click", () => {
    renderReclamos();
    renderGraficosReclamos();
  });
}

function renderChipsReclamo() {
  const list = document.getElementById("reclamo-pesos-list");
  if (!list) return;
  list.innerHTML = "";
  OperacionDraft.reclamoPesos.forEach((kg, i) => {
    const chip = document.createElement("span");
    chip.className = "piece-chip";
    chip.textContent = `Pieza #${i + 1}: ${kg.toFixed(2)} kg`;
    list.appendChild(chip);
  });

  const countEl = document.getElementById("reclamo-aero-count");
  const kgEl = document.getElementById("reclamo-aero-kg");
  if (countEl) countEl.textContent = String(OperacionDraft.reclamoPesos.length);
  if (kgEl) {
    kgEl.textContent = OperacionDraft.reclamoPesos.reduce((a, b) => a + b, 0).toFixed(2);
  }
}

function renderReclamos() {
  poblarSelectOrigenReclamo();
  const tbody = document.getElementById("reclamos-tbody");
  if (!tbody) return;

  const filtroTipo = document.getElementById("reclamos-filtro-tipo")?.value || "todos";
  const lista = AppState.reclamos.filter((r) => filtroTipo === "todos" || r.tipo === filtroTipo);

  tbody.innerHTML = "";
  lista.forEach((r) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${r.fecha}</td>
      <td>${r.tipo === "venta" ? "Orden de Despacho" : "Compra"} (${r.refId.slice(-4)})</td>
      <td>${r.motivo}</td>
      <td>${r.piezasCount || 0} pzas / ${(r.kgAfectados || 0).toFixed(2)} kg</td>
      <td><strong>${fmtMoney(r.monto)}</strong></td>
    `;
    tbody.appendChild(tr);
  });
}

function renderGraficosReclamos() {
  if (typeof Chart === "undefined") return;

  const filtroTipo = document.getElementById("reclamos-filtro-tipo")?.value || "todos";
  const filtrados = AppState.reclamos.filter((r) => filtroTipo === "todos" || r.tipo === filtroTipo);

  // 1. Consolidado por tipo
  const totalComprasRec = filtrados
    .filter((r) => r.tipo === "compra")
    .reduce((a, b) => a + Number(b.monto || 0), 0);
  const totalVentasRec = filtrados
    .filter((r) => r.tipo === "venta")
    .reduce((a, b) => a + Number(b.monto || 0), 0);

  const ctxCons = document.getElementById("chart-reclamos-consolidado");
  if (ctxCons) {
    if (chartConsolidado) chartConsolidado.destroy();
    chartConsolidado = new Chart(ctxCons, {
      type: "bar",
      data: {
        labels: ["Reclamos en Compras", "Reclamos en Órdenes de Despacho"],
        datasets: [
          {
            label: "Monto Consolidado",
            data: [totalComprasRec, totalVentasRec],
            backgroundColor: ["#155eef", "#b54708"]
          }
        ]
      },
      options: { responsive: true }
    });
  }

  // 2. Línea de tiempo de variabilidad (kg despachados/comprados y montos de reclamos)
  const fechasSet = new Set([
    ...AppState.compras.map((c) => c.fecha),
    ...AppState.ventas.map((v) => v.fecha),
    ...filtrados.map((r) => r.fecha)
  ]);
  const fechas = Array.from(fechasSet).sort();

  const serieKg = fechas.map((f) => {
    const kgC = AppState.compras
      .filter((c) => c.fecha === f)
      .reduce((a, b) => a + Number(b.kgTotales || 0), 0);
    const kgV = AppState.ventas
      .filter((v) => v.fecha === f)
      .reduce((a, b) => a + Number(v.kgTotales || 0), 0);
    return Number((kgC + kgV).toFixed(2));
  });

  const serieReclamos = fechas.map((f) =>
    filtrados.filter((r) => r.fecha === f).reduce((a, b) => a + Number(b.monto || 0), 0)
  );

  const ctxTime = document.getElementById("chart-variabilidad-timeline");
  if (ctxTime) {
    if (chartTimeline) chartTimeline.destroy();
    chartTimeline = new Chart(ctxTime, {
      type: "line",
      data: {
        labels: fechas,
        datasets: [
          {
            label: "Variabilidad Peso (kg)",
            data: serieKg,
            borderColor: "#155eef",
            tension: 0.25
          },
          {
            label: "Variabilidad Reclamos (Monto)",
            data: serieReclamos,
            borderColor: "#b42318",
            tension: 0.25
          }
        ]
      },
      options: { responsive: true }
    });
  }
}

// CONTABILIDAD, BALANCE Y TOP 5 MENSUAL DERIVADOS DE OPERACIONES REALES
function renderContabilidad() {
  const totalCompras = AppState.compras.reduce((a, b) => a + Number(b.total || 0), 0);
  const totalVentas = AppState.ventas.reduce((a, b) => a + Number(b.total || 0), 0);
  const totalGastos = AppState.gastos.reduce((a, b) => a + Number(b.monto || 0), 0);
  const totalReclamos = AppState.reclamos.reduce((a, b) => a + Number(b.monto || 0), 0);

  const balanceNeto = totalVentas - totalCompras - totalGastos - totalReclamos;

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = fmtMoney(val);
  };

  setTxt("kpi-ventas", totalVentas);
  setTxt("kpi-compras", totalCompras);
  setTxt("kpi-gastos", totalGastos + totalReclamos);
  setTxt("kpi-balance", balanceNeto);

  const mesActual = hoyISO().slice(0, 7);

  // Top 5 Productores del mes
  const mapProd = {};
  AppState.compras
    .filter((c) => (c.fecha || "").startsWith(mesActual))
    .forEach((c) => {
      mapProd[c.contraparteNombre] = (mapProd[c.contraparteNombre] || 0) + Number(c.total || 0);
    });

  const topProd = Object.entries(mapProd)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const ulProd = document.getElementById("top5-productores");
  if (ulProd) {
    ulProd.innerHTML =
      topProd.length > 0
        ? topProd.map(([nom, tot]) => `<li><strong>${nom}</strong> — ${fmtMoney(tot)}</li>`).join("")
        : `<li>Sin compras registradas este mes.</li>`;
  }

  // Top 5 Compradores del mes
  const mapComp = {};
  AppState.ventas
    .filter((v) => (v.fecha || "").startsWith(mesActual))
    .forEach((v) => {
      mapComp[v.contraparteNombre] = (mapComp[v.contraparteNombre] || 0) + Number(v.total || 0);
    });

  const topComp = Object.entries(mapComp)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const ulComp = document.getElementById("top5-compradores");
  if (ulComp) {
    ulComp.innerHTML =
      topComp.length > 0
        ? topComp.map(([nom, tot]) => `<li><strong>${nom}</strong> — ${fmtMoney(tot)}</li>`).join("")
        : `<li>Sin órdenes de despacho este mes.</li>`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initChatEvents();
  initReclamosEvents();
});
