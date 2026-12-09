/**
 * ============================================================================
 * APP.JS — NÚCLEO CENTRAL DE GESTIÓN COMERCIAL UNIVERSAL (MULTI-RUBRO)
 * Stack 100% Gratuito: GitHub Pages + Google Apps Script + Google Sheets
 * ============================================================================
 */
'use strict';

// ============================================================================
// 1. CONFIGURACIÓN GENERAL Y CONSTANTES DE NEGOCIO
// ============================================================================
const APP_CONFIG = Object.freeze({
  NOMBRE_PLATAFORMA: 'RutaComercial Pro',
  VERSION: '2.0.0',
  // Reemplazar con la URL real de despliegue de Google Apps Script (/exec)
  API_URL: window.APP_API_URL || '',
  STORAGE_KEY: 'rutacomercial_estado_v2',
  COLA_OFFLINE_KEY: 'rutacomercial_cola_offline_v2',
  SESION_KEY: 'rutacomercial_sesion_v2',
  META_REFERIDOS_EXONERACION: 8,
  MESES_EXONERADOS_POR_META: 2,
  METODOS_PAGO: Object.freeze([
    { id: 'pago_movil', etiqueta: 'Pago Móvil', moneda: 'VES', requiereRef: true },
    { id: 'binance', etiqueta: 'Binance (USDT)', moneda: 'USD', requiereRef: true },
    { id: 'efectivo_usd', etiqueta: 'Efectivo USD ($)', moneda: 'USD', requiereRef: false },
    { id: 'efectivo_bs', etiqueta: 'Efectivo Bs.', moneda: 'VES', requiereRef: false },
    { id: 'transferencia', etiqueta: 'Transferencia Bancaria', moneda: 'VES', requiereRef: true }
  ]),
  UNIDADES_BASE: Object.freeze([
    'kg', 'Piezas', 'Paño', 'Caja', 'Saco', 'Cesta', 'Litro', 'Unidad'
  ]),
  PLANES: Object.freeze({
    creador: {
      nombre: 'Creador (Acceso Total)',
      carritoInterno: true,
      carritoRemotoEnlace: true,
      enlaceAdscripcion: true,
      agenteIA: true,
      podioTop3: true,
      rutasOptimizadas: true,
      estadisticasAvanzadas: true,
      maxClientes: Infinity,
      maxProveedores: Infinity
    },
    plus: {
      nombre: 'Plan Plus (Mensualidad)',
      carritoInterno: true,
      carritoRemotoEnlace: true,
      enlaceAdscripcion: true,
      agenteIA: true,
      podioTop3: true,
      rutasOptimizadas: true,
      estadisticasAvanzadas: true,
      maxClientes: Infinity,
      maxProveedores: Infinity
    },
    cortesia: {
      nombre: 'Plan de Cortesía (Inicial Base)',
      carritoInterno: true,
      carritoRemotoEnlace: false,
      enlaceAdscripcion: false,
      agenteIA: false,
      podioTop3: false,
      rutasOptimizadas: false,
      estadisticasAvanzadas: false,
      maxClientes: 25,
      maxProveedores: 15
    }
  })
});

// ============================================================================
// 2. ESTADO GLOBAL ÚNICO (SANEADO Y AGNÓSTICO DE RUBRO/REGIÓN)
// ============================================================================
const AppState = {
  sesion: {
    autenticado: false,
    usuarioId: '',
    nombre: '',
    rol: 'cortesia',          // 'creador' | 'plus' | 'cortesia'
    vistaPreviaPlan: '',      // Solo para 'creador': '' | 'cortesia' | 'plus'
    estadoLicencia: 'activo', // 'activo' | 'vencido' | 'suspendido'
    venceEl: '',
    codigoReferido: '',
    referidosValidados: 0,
    mesesExonerados: 0,
    modoInvitadoPublico: false // true cuando un comprador abre ?adscripcion=...
  },

  perfilComercial: {
    nombreComercio: 'Mi Operación Comercial',
    rubroPrincipal: 'General',
    telefonoContacto: '',
    origenProductos: '',
    procesoDespacho: '',
    tiemposEntrega: '',
    politicaPagos: 'Aceptamos Pago Móvil, Binance, efectivo y transferencia.',
    top3Incentivos: {
      activo: true,
      periodo: '',
      premio1: 'Bonificación o despacho prioritario 1er lugar',
      premio2: 'Descuento especial 2do lugar',
      premio3: 'Detalle comercial 3er lugar'
    }
  },

  tasaCambio: {
    bcvOficial: 0,            // Referencia visible del BCV (Bs. por 1 USD)
    actualizadaEn: ''
  },

  ubicacionMediador: {
    modo: 'movil',            // 'movil' (GPS celular) | 'fija' (Local/Depósito)
    fija: {
      lat: null,
      lng: null,
      referencia: ''
    },
    movil: {
      lat: null,
      lng: null,
      precision: null,
      actualizadaEn: ''
    }
  },

  // Colecciones operativas
  catalogoRubros: [],         // { id, nombre, unidadCompra, unidadVenta, precioRefUsd, origen, descripcion, activo }
  proveedores: [],            // { id, nombre, cedula, telefono, zona, lat, lng, rubros, saldoPendienteUsd, activo }
  clientes: [],               // { id, nombre, cedula, telefono, zona, lat, lng, modalidad, rubrosInteres, pin, saldoPendienteUsd, activo }
  adscripcionesPendientes: [],// Prospectos llegados desde el enlace digital
  pedidosCarritoRemoto: [],   // Solicitudes enviadas por compradores desde su carrito web
  compras: [],                // Operaciones de compra a proveedores (con tasa congelada)
  ventas: [],                 // Operaciones de venta/despacho (con tasa congelada)
  pagosMovimientos: [],       // Cobros recibidos y pagos realizados (método, moneda, tasa congelada, ref)
  gastos: [],                 // Gastos operativos y de ruta (con tasa congelada)
  mermas: [],                 // Registro explícito de merma real por rubro/lote
  reclamos: [],               // Reclamos de calidad, peso o entrega
  vehiculos: [],              // Flota disponible para rutas
  chatMensajes: [],           // Mensajería interna / soporte
  referidosLista: [],         // Mediadores recomendados y su estado

  // Carritos en memoria de trabajo
  carritoInterno: [],         // Líneas del carrito actual del mediador en campo
  carritoPublico: [],         // Líneas del carrito de un comprador en vista pública

  // Sincronización
  colaOffline: [],
  sincronizando: false,
  ultimaSincronizacion: ''
};

// ============================================================================
// 3. UTILIDADES DE SEGURIDAD, FORMATO Y IDEMPOTENCIA
// ============================================================================
function escapeHtml(valor) {
  if (valor === null || valor === undefined) return '';
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function generarIdUnico(prefijo = 'OP') {
  const ts = Date.now().toString(36).toUpperCase();
  const rnd = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `${prefijo}-${ts}-${rnd}`;
}

function redondear2(num) {
  const n = Number(num);
  return Number.isFinite(n) ? Math.round((n + Number.EPSILON) * 100) / 100 : 0;
}

function formatearUsd(monto) {
  return `$${redondear2(monto).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatearBs(monto) {
  return `Bs. ${redondear2(monto).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fechaHoyISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function ahoraISO() {
  return new Date().toISOString();
}

function mostrarNotificacion(mensaje, tipo = 'info') {
  let contenedor = document.getElementById('toast-container');
  if (!contenedor) {
    contenedor = document.createElement('div');
    contenedor.id = 'toast-container';
    contenedor.className = 'toast-container';
    document.body.appendChild(contenedor);
  }
  const toast = document.createElement('div');
  toast.className = `toast toast-${tipo}`;
  toast.textContent = mensaje;
  contenedor.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('toast-hide');
    setTimeout(() => toast.remove(), 300);
  }, 3400);
}

// ============================================================================
// 4. CONTROL DE SESIÓN, ROLES (CREADOR EN INCÓGNITO), PLANES Y REFERIDOS
// ============================================================================
function obtenerPlanEfectivo() {
  if (AppState.sesion.rol === 'creador' && AppState.sesion.vistaPreviaPlan) {
    return AppState.sesion.vistaPreviaPlan;
  }
  return AppState.sesion.rol || 'cortesia';
}

function obtenerConfigPlan() {
  const planKey = obtenerPlanEfectivo();
  return APP_CONFIG.PLANES[planKey] || APP_CONFIG.PLANES.cortesia;
}

function tienePermisoPlan(permiso) {
  if (!AppState.sesion.autenticado) return false;
  if (AppState.sesion.rol !== 'creador' && AppState.sesion.estadoLicencia !== 'activo') {
    return false;
  }
  const cfg = obtenerConfigPlan();
  return Boolean(cfg[permiso]);
}

function cambiarVistaPreviaCreador(planSimulado) {
  if (AppState.sesion.rol !== 'creador') return;
  AppState.sesion.vistaPreviaPlan = ['cortesia', 'plus'].includes(planSimulado) ? planSimulado : '';
  guardarEstadoLocal();
  aplicarRestriccionesUI();
  const etiqueta = AppState.sesion.vistaPreviaPlan
    ? `Vista previa activa: ${APP_CONFIG.PLANES[AppState.sesion.vistaPreviaPlan].nombre}`
    : 'Modo Creador: Acceso total restaurado';
  mostrarNotificacion(etiqueta, 'info');
}

function calcularEstadoReferidos(totalValidados) {
  const validados = Math.max(0, parseInt(totalValidados, 10) || 0);
  const ciclosCompletos = Math.floor(validados / APP_CONFIG.META_REFERIDOS_EXONERACION);
  const faltantesParaSiguiente = APP_CONFIG.META_REFERIDOS_EXONERACION - (validados % APP_CONFIG.META_REFERIDOS_EXONERACION);
  const mesesExonerados = ciclosCompletos * APP_CONFIG.MESES_EXONERADOS_POR_META;
  return {
    validados,
    meta: APP_CONFIG.META_REFERIDOS_EXONERACION,
    ciclosCompletos,
    faltantesParaSiguiente,
    mesesExonerados
  };
}

/**
 * Inicia sesión tanto en navegador normal como en ventana incógnito.
 * Valida contra Google Apps Script para verificar credenciales, rol ('creador', 'plus', 'cortesia') y vigencia.
 */
async function iniciarSesionMediador(usuarioId, clavePin) {
  const idLimpio = String(usuarioId || '').trim();
  const claveLimpia = String(clavePin || '').trim();
  if (!idLimpio || !claveLimpia) {
    mostrarNotificacion('Ingresa tu ID de usuario y tu clave o PIN.', 'error');
    return false;
  }

  const resp = await apiCall('autenticarUsuario', {
    usuarioId: idLimpio,
    clave: claveLimpia
  }, { encolarSiFalla: false });

  if (!resp || !resp.ok) {
    mostrarNotificacion((resp && resp.error) || 'Credenciales inválidas o sin conexión para validar.', 'error');
    return false;
  }

  const u = resp.usuario || {};
  AppState.sesion = {
    autenticado: true,
    usuarioId: u.usuarioId || idLimpio,
    nombre: u.nombre || idLimpio,
    rol: u.rol || 'cortesia',
    vistaPreviaPlan: '',
    estadoLicencia: u.estadoLicencia || 'activo',
    venceEl: u.venceEl || '',
    codigoReferido: u.codigoReferido || idLimpio,
    referidosValidados: Number(u.referidosValidados || 0),
    mesesExonerados: Number(u.mesesExonerados || 0),
    modoInvitadoPublico: false
  };

  if (resp.perfilComercial) {
    Object.assign(AppState.perfilComercial, resp.perfilComercial);
  }
  if (resp.tasaBcv) {
    AppState.tasaCambio.bcvOficial = Number(resp.tasaBcv) || AppState.tasaCambio.bcvOficial;
    AppState.tasaCambio.actualizadaEn = ahoraISO();
  }

  guardarEstadoLocal();
  aplicarRestriccionesUI();
  mostrarNotificacion(`Bienvenido, ${AppState.sesion.nombre}`, 'success');
  await sincronizarTodoDesdeServidor();
  return true;
}

function cerrarSesionMediador() {
  AppState.sesion = {
    autenticado: false,
    usuarioId: '',
    nombre: '',
    rol: 'cortesia',
    vistaPreviaPlan: '',
    estadoLicencia: 'activo',
    venceEl: '',
    codigoReferido: '',
    referidosValidados: 0,
    mesesExonerados: 0,
    modoInvitadoPublico: false
  };
  localStorage.removeItem(APP_CONFIG.SESION_KEY);
  aplicarRestriccionesUI();
}

function aplicarRestriccionesUI() {
  const esCreador = AppState.sesion.rol === 'creador';
  const barraAuditor = document.getElementById('barra-auditor-creador');
  if (barraAuditor) {
    barraAuditor.style.display = (AppState.sesion.autenticado && esCreador) ? 'flex' : 'none';
  }

  // Elementos marcados con data-requiere-permiso="agenteIA" | "enlaceAdscripcion" | "podioTop3" | etc.
  document.querySelectorAll('[data-requiere-permiso]').forEach((el) => {
    const permiso = el.getAttribute('data-requiere-permiso');
    const permitido = tienePermisoPlan(permiso);
    el.classList.toggle('funcion-bloqueada-plan', !permitido);
    if (el.tagName === 'BUTTON' || el.tagName === 'INPUT' || el.tagName === 'SELECT') {
      el.disabled = !permitido;
    }
  });

  actualizarBadgeLicenciaUI();
  actualizarBadgeColaOffline();
  actualizarIndicadorTasaUI();
}

function actualizarBadgeLicenciaUI() {
  const el = document.getElementById('badge-plan-actual');
  if (!el) return;
  const cfg = obtenerConfigPlan();
  const ref = calcularEstadoReferidos(AppState.sesion.referidosValidados);
  el.textContent = `${cfg.nombre} · Referidos: ${ref.validados}/${ref.meta}`;
}

// ============================================================================
// 5. TASA BCV VISIBLE + TASA CONGELADA E INMUTABLE POR NEGOCIACIÓN
// ============================================================================
function actualizarTasaBcvReferencia(nuevaTasa) {
  const valor = Number(nuevaTasa);
  if (!Number.isFinite(valor) || valor <= 0) {
    mostrarNotificacion('Ingresa una tasa BCV válida mayor a 0.', 'error');
    return false;
  }
  AppState.tasaCambio.bcvOficial = redondear2(valor);
  AppState.tasaCambio.actualizadaEn = ahoraISO();
  guardarEstadoLocal();
  actualizarIndicadorTasaUI();
  mostrarNotificacion(`Tasa BCV de referencia actualizada: ${formatearBs(valor)} / USD`, 'success');
  return true;
}

function actualizarIndicadorTasaUI() {
  const el = document.getElementById('indicador-tasa-bcv');
  if (el) {
    el.textContent = AppState.tasaCambio.bcvOficial > 0
      ? `BCV Ref: ${formatearBs(AppState.tasaCambio.bcvOficial)}`
      : 'BCV Ref: Sin definir';
  }
  // Precarga en inputs de tasa de formularios activos si están vacíos
  document.querySelectorAll('input[data-tasa-negociacion]').forEach((inp) => {
    if (!inp.value && AppState.tasaCambio.bcvOficial > 0) {
      inp.value = AppState.tasaCambio.bcvOficial;
    }
  });
}

/**
 * Congela la tasa empleada en el momento exacto de la operación.
 * Aunque la tasa BCV o paralela cambie horas después, este objeto nunca se recalcula.
 */
function prepararDatosMonetariosCongelados({ montoOriginal, monedaOriginal, tasaNegociada }) {
  const tasa = Number(tasaNegociada) > 0
    ? redondear2(tasaNegociada)
    : redondear2(AppState.tasaCambio.bcvOficial);

  const monto = redondear2(montoOriginal);
  const moneda = monedaOriginal === 'VES' ? 'VES' : 'USD';

  let equivalenteUsd = monto;
  let equivalenteBs = tasa > 0 ? redondear2(monto * tasa) : 0;

  if (moneda === 'VES') {
    equivalenteBs = monto;
    equivalenteUsd = tasa > 0 ? redondear2(monto / tasa) : 0;
  }

  return Object.freeze({
    montoOriginal: monto,
    monedaOriginal: moneda,
    tasaCongelada: tasa,
    tasaBcvReferenciaMomento: AppState.tasaCambio.bcvOficial,
    equivalenteUsd,
    equivalenteBs,
    inmutable: true
  });
}

// ============================================================================
// 6. UBICACIÓN DUAL DEL MEDIADOR (BASE FIJA VS. MÓVIL GPS EN TIEMPO REAL)
// ============================================================================
function establecerModoUbicacionMediador(modo) {
  if (modo !== 'fija' && modo !== 'movil') return;
  AppState.ubicacionMediador.modo = modo;
  guardarEstadoLocal();
  if (modo === 'movil') {
    actualizarGpsMovilMediador();
  }
  mostrarNotificacion(
    modo === 'fija'
      ? 'Ubicación del mediador en Modo Base Fija (Local).'
      : 'Ubicación del mediador en Modo Móvil (GPS en tiempo real).',
    'info'
  );
}

function guardarBaseFijaMediador(lat, lng, referencia = '') {
  const la = Number(lat);
  const lo = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(lo)) {
    mostrarNotificacion('Coordenadas inválidas para la base fija.', 'error');
    return false;
  }
  AppState.ubicacionMediador.fija = {
    lat: la,
    lng: lo,
    referencia: String(referencia || '').trim()
  };
  AppState.ubicacionMediador.modo = 'fija';
  guardarEstadoLocal();
  mostrarNotificacion('Ubicación de Base Fija guardada.', 'success');
  return true;
}

function actualizarGpsMovilMediador() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      mostrarNotificacion('Este dispositivo no soporta geolocalización.', 'error');
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        AppState.ubicacionMediador.movil = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          precision: Math.round(pos.coords.accuracy || 0),
          actualizadaEn: ahoraISO()
        };
        guardarEstadoLocal();
        resolve(AppState.ubicacionMediador.movil);
      },
      () => {
        mostrarNotificacion('No se pudo obtener el GPS actual del celular.', 'warning');
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  });
}

/**
 * Devuelve el punto activo real (fijo o móvil) o null si aún no está configurado.
 * Nunca inventa coordenadas de respaldo.
 */
function obtenerUbicacionActivaMediador() {
  const u = AppState.ubicacionMediador;
  if (u.modo === 'fija' && Number.isFinite(u.fija.lat) && Number.isFinite(u.fija.lng)) {
    return { modo: 'fija', lat: u.fija.lat, lng: u.fija.lng, etiqueta: u.fija.referencia || 'Base Fija' };
  }
  if (u.modo === 'movil' && Number.isFinite(u.movil.lat) && Number.isFinite(u.movil.lng)) {
    return { modo: 'movil', lat: u.movil.lat, lng: u.movil.lng, etiqueta: 'GPS Móvil Actual' };
  }
  return null;
}

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return redondear2(R * c);
}

// ============================================================================
// 7. ENLACES DIGITALES (ADSCRIPCIÓN + CARRITO + AGENTE IA / REFERIDOS)
// ============================================================================
function generarEnlaceAdscripcionYCatalogo() {
  const base = `${window.location.origin}${window.location.pathname}`;
  const mediadorId = encodeURIComponent(AppState.sesion.usuarioId || 'mediador');
  return `${base}?adscripcion=${mediadorId}`;
}

function generarEnlaceRecomendacionMediador() {
  const base = `${window.location.origin}${window.location.pathname}`;
  const ref = encodeURIComponent(AppState.sesion.codigoReferido || AppState.sesion.usuarioId || '');
  return `${base}?ref=${ref}`;
}

async function copiarAlPortapapeles(texto, mensajeExito = 'Enlace copiado al portapapeles.') {
  try {
    await navigator.clipboard.writeText(texto);
    mostrarNotificacion(mensajeExito, 'success');
    return true;
  } catch (_) {
    mostrarNotificacion('No se pudo copiar automáticamente. Cópialo manualmente.', 'warning');
    return false;
  }
}

// ============================================================================
// 8. COMPRESOR DE IMÁGENES (BLANCO Y NEGRO POR DEFECTO CON OPCIÓN A COLOR)
// ============================================================================
function comprimirImagenOperativa(archivoFile, opciones = {}) {
  const {
    maxAncho = 1024,
    calidad = 0.72,
    aColor = false // Por defecto false = Blanco y Negro de alto contraste
  } = opciones;

  return new Promise((resolve, reject) => {
    if (!archivoFile) {
      resolve(null);
      return;
    }
    const lector = new FileReader();
    lector.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    lector.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen inválido.'));
      img.onload = () => {
        let ancho = img.width;
        let alto = img.height;
        if (ancho > maxAncho) {
          alto = Math.round((alto * maxAncho) / ancho);
          ancho = maxAncho;
        }
        const canvas = document.createElement('canvas');
        canvas.width = ancho;
        canvas.height = alto;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, ancho, alto);

        if (!aColor) {
          const imgData = ctx.getImageData(0, 0, ancho, alto);
          const data = imgData.data;
          for (let i = 0; i < data.length; i += 4) {
            // Luminancia perceptual + ligero refuerzo de contraste para facturas/tickets
            const gris = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
            const contrastado = Math.min(255, Math.max(0, (gris - 128) * 1.18 + 128));
            data[i] = contrastado;
            data[i + 1] = contrastado;
            data[i + 2] = contrastado;
          }
          ctx.putImageData(imgData, 0, 0);
        }

        const base64 = canvas.toDataURL('image/jpeg', calidad);
        resolve({
          base64,
          modoColor: aColor ? 'color' : 'bn',
          ancho,
          alto
        });
      };
      img.src = ev.target.result;
    };
    lector.readAsDataURL(archivoFile);
  });
}

// ============================================================================
// 9. API CLIENT + COLA OFFLINE IDEMPOTENTE (MODO CAMPO SIN SEÑAL)
// ============================================================================
function guardarEstadoLocal() {
  try {
    localStorage.setItem(APP_CONFIG.SESION_KEY, JSON.stringify(AppState.sesion));
    const snapshot = {
      perfilComercial: AppState.perfilComercial,
      tasaCambio: AppState.tasaCambio,
      ubicacionMediador: AppState.ubicacionMediador,
      catalogoRubros: AppState.catalogoRubros,
      proveedores: AppState.proveedores,
      clientes: AppState.clientes,
      adscripcionesPendientes: AppState.adscripcionesPendientes,
      pedidosCarritoRemoto: AppState.pedidosCarritoRemoto,
      compras: AppState.compras,
      ventas: AppState.ventas,
      pagosMovimientos: AppState.pagosMovimientos,
      gastos: AppState.gastos,
      mermas: AppState.mermas,
      reclamos: AppState.reclamos,
      vehiculos: AppState.vehiculos,
      chatMensajes: AppState.chatMensajes,
      referidosLista: AppState.referidosLista,
      ultimaSincronizacion: AppState.ultimaSincronizacion
    };
    localStorage.setItem(APP_CONFIG.STORAGE_KEY, JSON.stringify(snapshot));
    localStorage.setItem(APP_CONFIG.COLA_OFFLINE_KEY, JSON.stringify(AppState.colaOffline));
  } catch (err) {
    console.warn('Advertencia al persistir en localStorage:', err);
  }
}

function cargarEstadoLocal() {
  try {
    const sesionGuardada = localStorage.getItem(APP_CONFIG.SESION_KEY);
    if (sesionGuardada) {
      Object.assign(AppState.sesion, JSON.parse(sesionGuardada));
    }
    const estadoGuardado = localStorage.getItem(APP_CONFIG.STORAGE_KEY);
    if (estadoGuardado) {
      const parsed = JSON.parse(estadoGuardado);
      Object.keys(parsed).forEach((k) => {
        if (k in AppState) AppState[k] = parsed[k];
      });
    }
    const colaGuardada = localStorage.getItem(APP_CONFIG.COLA_OFFLINE_KEY);
    if (colaGuardada) {
      AppState.colaOffline = JSON.parse(colaGuardada) || [];
    }
  } catch (err) {
    console.warn('Error cargando estado local:', err);
  }
}

function encolarOperacionOffline(accion, payload) {
  const idempotencyKey = payload.id || generarIdUnico('SYNC');
  const existe = AppState.colaOffline.some((item) => item.idempotencyKey === idempotencyKey && item.accion === accion);
  if (existe) return;

  AppState.colaOffline.push({
    idempotencyKey,
    accion,
    payload: { ...payload, id: idempotencyKey },
    creadoEn: ahoraISO(),
    intentos: 0
  });
  guardarEstadoLocal();
  actualizarBadgeColaOffline();
}

function actualizarBadgeColaOffline() {
  const btn = document.getElementById('btn-sincronizar-offline');
  if (!btn) return;
  const total = AppState.colaOffline.length;
  btn.textContent = total > 0 ? `Sincronizar pendientes (${total})` : 'Sincronizado';
  btn.classList.toggle('tiene-pendientes', total > 0);
}

async function apiCall(accion, payload = {}, opciones = {}) {
  const { encolarSiFalla = true, silenciarError = false } = opciones;

  if (!APP_CONFIG.API_URL) {
    if (encolarSiFalla) {
      encolarOperacionOffline(accion, payload);
      return { ok: true, offline: true, mensaje: 'Guardado localmente (pendiente de URL de servidor).' };
    }
    return { ok: false, error: 'URL de servidor no configurada.' };
  }

  if (!navigator.onLine) {
    if (encolarSiFalla) {
      encolarOperacionOffline(accion, payload);
      mostrarNotificacion('Sin conexión: guardado en cola offline para sincronizar luego.', 'warning');
      return { ok: true, offline: true };
    }
    return { ok: false, error: 'Sin conexión a internet.' };
  }

  try {
    const cuerpo = {
      accion,
      mediadorId: AppState.sesion.usuarioId || payload.mediadorId || '',
      rol: AppState.sesion.rol || '',
      ...payload
    };

    const respuesta = await fetch(APP_CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(cuerpo)
    });

    const data = await respuesta.json();
    if (!data.ok && encolarSiFalla && data.reintentable) {
      encolarOperacionOffline(accion, payload);
    }
    return data;
  } catch (error) {
    if (encolarSiFalla) {
      encolarOperacionOffline(accion, payload);
      if (!silenciarError) {
        mostrarNotificacion('Señal inestable: operación resguardada en cola offline.', 'warning');
      }
      return { ok: true, offline: true };
    }
    return { ok: false, error: error.message || 'Error de red' };
  }
}

async function procesarColaOffline() {
  if (AppState.sincronizando || AppState.colaOffline.length === 0 || !navigator.onLine) {
    return;
  }
  AppState.sincronizando = true;
  const pendientes = [...AppState.colaOffline];
  const restantes = [];

  for (const item of pendientes) {
    const res = await apiCall(item.accion, item.payload, { encolarSiFalla: false, silenciarError: true });
    if (!res || !res.ok) {
      item.intentos += 1;
      restantes.push(item);
    }
  }

  AppState.colaOffline = restantes;
  AppState.sincronizando = false;
  guardarEstadoLocal();
  actualizarBadgeColaOffline();

  if (restantes.length === 0 && pendientes.length > 0) {
    mostrarNotificacion(`Se sincronizaron ${pendientes.length} operaciones pendientes.`, 'success');
    await sincronizarTodoDesdeServidor();
  }
}

async function sincronizarTodoDesdeServidor() {
  if (!AppState.sesion.autenticado || !APP_CONFIG.API_URL || !navigator.onLine) return;
  const res = await apiCall('obtenerEstadoCompleto', {}, { encolarSiFalla: false, silenciarError: true });
  if (!res || !res.ok || !res.datos) return;

  const d = res.datos;
  if (Array.isArray(d.catalogoRubros)) AppState.catalogoRubros = d.catalogoRubros;
  if (Array.isArray(d.proveedores)) AppState.proveedores = d.proveedores;
  if (Array.isArray(d.clientes)) AppState.clientes = d.clientes;
  if (Array.isArray(d.adscripcionesPendientes)) AppState.adscripcionesPendientes = d.adscripcionesPendientes;
  if (Array.isArray(d.pedidosCarritoRemoto)) AppState.pedidosCarritoRemoto = d.pedidosCarritoRemoto;
  if (Array.isArray(d.compras)) AppState.compras = d.compras;
  if (Array.isArray(d.ventas)) AppState.ventas = d.ventas;
  if (Array.isArray(d.pagosMovimientos)) AppState.pagosMovimientos = d.pagosMovimientos;
  if (Array.isArray(d.gastos)) AppState.gastos = d.gastos;
  if (Array.isArray(d.mermas)) AppState.mermas = d.mermas;
  if (Array.isArray(d.reclamos)) AppState.reclamos = d.reclamos;
  if (Array.isArray(d.vehiculos)) AppState.vehiculos = d.vehiculos;
  if (Array.isArray(d.chatMensajes)) AppState.chatMensajes = d.chatMensajes;
  if (Array.isArray(d.referidosLista)) AppState.referidosLista = d.referidosLista;

  if (d.licencia) {
    AppState.sesion.rol = d.licencia.rol || AppState.sesion.rol;
    AppState.sesion.estadoLicencia = d.licencia.estadoLicencia || AppState.sesion.estadoLicencia;
    AppState.sesion.venceEl = d.licencia.venceEl || AppState.sesion.venceEl;
    AppState.sesion.referidosValidados = Number(d.licencia.referidosValidados ?? AppState.sesion.referidosValidados);
  }

  AppState.ultimaSincronizacion = ahoraISO();
  guardarEstadoLocal();
  aplicarRestriccionesUI();
  document.dispatchEvent(new CustomEvent('app:datos-actualizados'));
}

// ============================================================================
// 10. NAVEGACIÓN DE PESTAÑAS Y DETECCIÓN DE MODO ENLACE PÚBLICO
// ============================================================================
function cambiarTab(nombreTab) {
  document.querySelectorAll('.tab-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `tab-${nombreTab}`);
  });
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === nombreTab);
  });
  document.dispatchEvent(new CustomEvent('app:tab-cambiado', { detail: { tab: nombreTab } }));
}

function evaluarParametrosUrl() {
  const params = new URLSearchParams(window.location.search);
  const adscripcionMediador = params.get('adscripcion');
  const codigoRef = params.get('ref');

  if (adscripcionMediador) {
    AppState.sesion.modoInvitadoPublico = true;
    document.body.classList.add('modo-portal-comprador');
    document.dispatchEvent(new CustomEvent('app:portal-comprador-activo', {
      detail: { mediadorId: adscripcionMediador }
    }));
  } else if (codigoRef) {
    document.body.classList.add('modo-registro-mediador');
    document.dispatchEvent(new CustomEvent('app:registro-referido-activo', {
      detail: { codigoReferido: codigoRef }
    }));
  }
}

// ============================================================================
// 11. INICIALIZACIÓN GLOBAL
// ============================================================================
window.addEventListener('online', () => {
  mostrarNotificacion('Conexión restablecida. Sincronizando pendientes...', 'info');
  procesarColaOffline();
});

document.addEventListener('DOMContentLoaded', () => {
  cargarEstadoLocal();
  evaluarParametrosUrl();
  aplicarRestriccionesUI();

  if (AppState.sesion.autenticado && !AppState.sesion.modoInvitadoPublico) {
    procesarColaOffline().then(() => sincronizarTodoDesdeServidor());
  }
});
