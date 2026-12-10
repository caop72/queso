(function (global) {
  "use strict";

  let mapaInstancia = null;

  function actualizarMapaSiExiste() {
    const contenedor = document.getElementById("mapa-operativo");
    if (!contenedor || typeof global.L === "undefined") return;

    if (!mapaInstancia) {
      mapaInstancia = global.L.map("mapa-operativo").setView([10.4806, -66.9036], 11);
      global.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap"
      }).addTo(mapaInstancia);
    }

    setTimeout(() => {
      if (mapaInstancia) {
        mapaInstancia.invalidateSize();
      }
    }, 120);
  }

  function cambiarVista(vistaId) {
    if (!vistaId) return;

    const secciones = Array.from(document.querySelectorAll(".vista-seccion, [id^='vista-']"));
    secciones.forEach((sec) => {
      const coincide = sec.id === vistaId;
      sec.hidden = !coincide;
      sec.style.display = coincide ? "block" : "none";
      sec.classList.toggle("active", coincide);
    });

    const botones = Array.from(document.querySelectorAll(".nav-btn[data-vista]"));
    let textoTitulo = "";
    botones.forEach((btn) => {
      const activo = btn.getAttribute("data-vista") === vistaId;
      btn.classList.toggle("active", activo);
      if (activo) {
        textoTitulo = btn.textContent.trim();
      }
    });

    const tituloEl = document.getElementById("titulo-vista-actual");
    if (tituloEl && textoTitulo) {
      tituloEl.textContent = textoTitulo;
    }

    if (vistaId === "vista-mapa") {
      actualizarMapaSiExiste();
    }
  }

  function abrirModalRubro() {
    const modal = document.getElementById("modal-rubro");
    if (!modal) return;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    const inputNombre = document.getElementById("rubro-nombre");
    if (inputNombre) {
      setTimeout(() => inputNombre.focus(), 50);
    }
  }

  function cerrarModalRubro() {
    const modal = document.getElementById("modal-rubro");
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    const form = document.getElementById("form-nuevo-rubro");
    if (form) form.reset();
  }

  function inicializarEventos() {
    document.addEventListener("click", (event) => {
      const navBtn = event.target.closest(".nav-btn[data-vista]");
      if (navBtn) {
        event.preventDefault();
        cambiarVista(navBtn.getAttribute("data-vista"));
        return;
      }

      if (event.target.closest("#btn-add-rubro")) {
        event.preventDefault();
        abrirModalRubro();
        return;
      }

      if (
        event.target.closest("#btn-cerrar-modal-rubro") ||
        event.target.closest("#btn-cancelar-rubro") ||
        event.target.id === "modal-rubro"
      ) {
        cerrarModalRubro();
        return;
      }

      if (event.target.closest("#btn-toggle-sidebar")) {
        const sidebar = document.getElementById("sidebar-menu");
        if (sidebar) sidebar.classList.toggle("collapsed");
        return;
      }

      if (event.target.closest("#btn-sync-sheets")) {
        if (typeof global.sincronizarDesdeSheets === "function") {
          global.sincronizarDesdeSheets().catch((err) => {
            console.error("Error al sincronizar:", err);
          });
        }
      }
    });

    const formRubro = document.getElementById("form-nuevo-rubro");
    if (formRubro) {
      formRubro.addEventListener("submit", (event) => {
        event.preventDefault();
        const nombre = document.getElementById("rubro-nombre")?.value || "";
        const unidadesCompra = document.getElementById("rubro-unidades-compra")?.value || "";
        const unidadesVenta = document.getElementById("rubro-unidades-venta")?.value || "";
        const permiteDetallado = Boolean(document.getElementById("rubro-permite-detallado")?.checked);

        if (typeof global.agregarRubro === "function") {
          global.agregarRubro({
            nombre,
            unidadesCompra,
            unidadesVenta,
            permiteDetallado
          });
        }

        cerrarModalRubro();
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        cerrarModalRubro();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    inicializarEventos();

    if (typeof global.sincronizarDesdeSheets === "function") {
      global.sincronizarDesdeSheets().catch((err) => {
        console.warn("Sincronización inicial omitida o sin URL:", err);
      });
    } else if (typeof global.renderizarTodo === "function") {
      global.renderizarTodo();
    }

    const vistaActiva =
      document.querySelector(".nav-btn.active[data-vista]")?.getAttribute("data-vista") ||
      "vista-mercancia";
    cambiarVista(vistaActiva);
  });

  global.cambiarVista = cambiarVista;
  global.abrirModalRubro = abrirModalRubro;
  global.cerrarModalRubro = cerrarModalRubro;
})(window);
