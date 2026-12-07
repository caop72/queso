/**
 * ============================================================================
 * SISTEMA DE GESTIÓN PARA MEDIADOR DE QUESO ARTESANAL (GUÁRICO)
 * ARCHIVO 3: app.js (Controlador Principal, Sesión, PIN/Biometría y API)
 * ============================================================================
 */

const EstadoApp = {
  apiUrl: (window.CONFIG_APP && window.CONFIG_APP.API_URL) || '',
  usuario: null,
  pinActual: '',
  tasaDia: 50.0,
  pestanaActiva: 'panel',
  dashboardCache: null,
  usuariosCache: [],
  pollChatTimer: null
};

document.addEventListener('DOMContentLoaded', () => {
  configurarEventosNavegacionInicial();
  configurarEventosPINYBiometria();
  configurarEventosBarraSuperior();
  configurarEventosPestanas();
  restaurarTasaGuardada();
});

/* ============================================================================
   COMUNICACIÓN CON GOOGLE APPS SCRIPT
   ============================================================================ */

async function llamarBackendGET(paramsObj = {}) {
  if (!EstadoApp.apiUrl) {
    throw new Error('Falta configurar la URL del backend en CONFIG_APP.API_URL');
  }
  const url = new URL(EstadoApp.apiUrl);
  Object.keys(paramsObj).forEach((clave) => {
    if (paramsObj[clave] !== undefined && paramsObj[clave] !== null && paramsObj[clave] !== '') {
      url.searchParams.set(clave, paramsObj[clave]);
    }
  });

  const resp = await fetch(url.toString(), { method: 'GET' });
  const texto = await resp.text();
  try {
    return JSON.parse(texto);
  } catch (e) {
    throw new Error('Respuesta inválida del servidor: ' + texto.slice(0, 140));
  }
}

async function llamarBackendPOST(payloadObj = {}) {
  if (!EstadoApp.apiUrl) {
    throw new Error('Falta configurar la URL del backend en CONFIG_APP.API_URL');
  }
  // text/plain evita preflight CORS estricto con Google Apps Script Web Apps
  const resp = await fetch(EstadoApp.apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payloadObj)
  });
  const texto = await resp.text();
  try {
    return JSON.parse(texto);
  } catch (e) {
    throw new Error('Respuesta inválida del servidor: ' + texto.slice(0, 140));
  }
}

function obtenerCredencialesActivas() {
  if (!EstadoApp.usuario || !EstadoApp.pinActual) return {};
  return {
    id_usuario: EstadoApp.usuario.id_usuario,
    pin: EstadoApp.pinActual
  };
}

function convertirAUSD(monto, moneda, tasa = EstadoApp.tasaDia) {
  const val = Number(monto) || 0;
  const tasaNum = Number(tasa) || 1;
  if (String(moneda).toUpperCase() === 'USD') {
    return Number(val.toFixed(2));
  }
  return tasaNum > 0 ? Number((val / tasaNum).toFixed(2)) : 0;
}

function formatearUSD(monto) {
  const num = Number(monto) || 0;
  return '$' + num.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* ============================================================================
   BIENVENIDA Y ACCESO (PIN DE 4 DÍGITOS + BIOMETRÍA OPCIONAL)
   ============================================================================ */

function configurarEventosNavegacionInicial() {
  const btnIrAcceso = document.getElementById('btn-ir-acceso');
  const btnVolverBienvenida = document.getElementById('btn-volver-bienvenida');
  const btnOlvidePin = document.getElementById('btn-olvide-pin');

  if (btnIrAcceso) {
    btnIrAcceso.addEventListener('click', () => {
      mostrarVista('vista-acceso');
      const telInput = document.getElementById('login-telefono');
      if (telInput && !telInput.value) {
        const ultimoTel = localStorage.getItem('qg_ultimo_telefono');
        if (ultimoTel) telInput.value = ultimoTel;
      }
    });
  }

  if (btnVolverBienvenida) {
    btnVolverBienvenida.addEventListener('click', () => {
      limpiarAvisoAcceso();
      mostrarVista('vista-bienvenida');
    });
  }

  if (btnOlvidePin) {
    btnOlvidePin.addEventListener('click', () => {
      mostrarAvisoAcceso(
        'Para restablecer tu PIN de 4 dígitos o revisar un bloqueo de cuenta, comunícate directamente con el administrador. No se requiere correo electrónico.',
        'ok'
      );
    });
  }
}

function mostrarVista(idVista) {
  document.querySelectorAll('.pantalla').forEach((sec) => sec.classList.remove('activa'));
  const destino = document.getElementById(idVista);
  if (destino) destino.classList.add('activa');
}

function configurarEventosPINYBiometria() {
  const pinInput = document.getElementById('login-pin');
  const btnBorrar = document.getElementById('btn-pin-borrar');
  const btnLimpiar = document.getElementById('btn-pin-limpiar');
  const btnLogin = document.getElementById('btn-login-enviar');
  const btnBiometria = document.getElementById('btn-biometria');

  document.querySelectorAll('.tecla-pin[data-digito]').forEach((tecla) => {
    tecla.addEventListener('click', () => {
      const actual = (pinInput.value || '').replace(/\D/g, '');
      if (actual.length < 4) {
        pinInput.value = actual + tecla.dataset.digito;
        actualizarCasillasPIN(pinInput.value);
        if (pinInput.value.length === 4) {
          ejecutarInicioSesion();
        }
      }
    });
  });

  if (pinInput) {
    pinInput.addEventListener('input', () => {
      pinInput.value = pinInput.value.replace(/\D/g, '').slice(0, 4);
      actualizarCasillasPIN(pinInput.value);
    });

    pinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        ejecutarInicioSesion();
      }
    });
  }

  if (btnBorrar) {
    btnBorrar.addEventListener('click', () => {
      pinInput.value = (pinInput.value || '').slice(0, -1);
      actualizarCasillasPIN(pinInput.value);
    });
  }

  if (btnLimpiar) {
    btnLimpiar.addEventListener('click', () => {
      pinInput.value = '';
      actualizarCasillasPIN('');
    });
  }

  if (btnLogin) {
    btnLogin.addEventListener('click', () => ejecutarInicioSesion());
  }

  if (btnBiometria) {
    btnBiometria.addEventListener('click', () => ejecutarAccesoBiometricoLocal());
  }
}

function actualizarCasillasPIN(valorPin) {
  const chars = String(valorPin || '').split('');
  for (let i = 0; i < 4; i++) {
    const box = document.getElementById(`pin-box-${i}`);
    if (!box) continue;
    if (chars[i]) {
      box.textContent = '●';
      box.classList.add('llena');
    } else {
      box.textContent = '•';
      box.classList.remove('llena');
    }
  }
}

function mostrarAvisoAcceso(texto, tipo = 'error') {
  const aviso = document.getElementById('mensaje-acceso');
  if (!aviso) return;
  aviso.textContent = texto;
  aviso.className = `aviso-estado ${tipo}`;
}

function limpiarAvisoAcceso() {
  const aviso = document.getElementById('mensaje-acceso');
  if (!aviso) return;
  aviso.textContent = '';
  aviso.className = 'aviso-estado oculto';
}

async function ejecutarInicioSesion(telefonoForzado = null, pinForzado = null) {
  const telInput = document.getElementById('login-telefono');
  const pinInput = document.getElementById('login-pin');
  const telefono = (telefonoForzado !== null ? telefonoForzado : telInput.value || '').trim();
  const pin = (pinForzado !== null ? pinForzado : pinInput.value || '').trim();

  if (!telefono) {
    mostrarAvisoAcceso('Por favor ingresa tu número de teléfono.', 'error');
    return;
  }
  if (!/^\d{4}$/.test(pin)) {
    mostrarAvisoAcceso('El PIN debe tener exactamente 4 dígitos numéricos.', 'error');
    return;
  }

  mostrarAvisoAcceso('Verificando credenciales...', 'ok');

  try {
    const resp = await llamarBackendPOST({
      action: 'login',
      telefono: telefono,
      pin: pin
    });

    if (resp.status !== 'ok') {
      mostrarAvisoAcceso(resp.mensaje || 'No fue posible iniciar sesión.', 'error');
      return;
    }

    EstadoApp.usuario = resp.usuario;
    EstadoApp.pinActual = pin;
    localStorage.setItem('qg_ultimo_telefono', telefono);

    // Guardar llave local vinculada al dispositivo para acceso rápido biométrico/equipo si lo desea
    localStorage.setItem(
      'qg_acceso_equipo',
      JSON.stringify({ telefono: telefono, pin: pin, nombre: resp.usuario.nombre })
    );

    limpiarAvisoAcceso();
    pinInput.value = '';
    actualizarCasillasPIN('');
    iniciarInterfazAutenticada();
  } catch (err) {
    mostrarAvisoAcceso('Error de conexión al validar el acceso: ' + err.message, 'error');
  }
}

function ejecutarAccesoBiometricoLocal() {
  const guardadoRaw = localStorage.getItem('qg_acceso_equipo');
  if (!guardadoRaw) {
    mostrarAvisoAcceso(
      'Primero inicia sesión una vez con tu teléfono y PIN de 4 dígitos en este dispositivo para habilitar el acceso rápido local.',
      'error'
    );
    return;
  }
  try {
    const guardado = JSON.parse(guardadoRaw);
    if (guardado.telefono && guardado.pin) {
      ejecutarInicioSesion(guardado.telefono, guardado.pin);
    }
  } catch (e) {
    mostrarAvisoAcceso('No se pudo leer el acceso guardado del equipo.', 'error');
  }
}

function iniciarInterfazAutenticada() {
  document.querySelectorAll('.pantalla').forEach((sec) => sec.classList.remove('activa'));
  document.getElementById('app-principal').classList.remove('oculto');

  document.getElementById('nombre-usuario-activo').textContent = EstadoApp.usuario.nombre;
  document.getElementById('rol-usuario-activo').textContent = EstadoApp.usuario.rol;

  const esMediador = EstadoApp.usuario.rol === 'mediador';
  document.querySelectorAll('.solo-mediador').forEach((el) => {
    if (esMediador) {
      el.classList.remove('oculto-por-rol');
      el.style.display = '';
    } else {
      el.style.display = 'none';
    }
  });

  activarPestana('panel');
  cargarDatosDePestana('panel');
}

/* ============================================================================
   BARRA SUPERIOR Y NAVEGACIÓN POR PESTAÑAS
   ============================================================================ */

function restaurarTasaGuardada() {
  const tasaGuardada = localStorage.getItem('qg_tasa_dia');
  const inputTasa = document.getElementById('tasa-dia-global');
  if (tasaGuardada && Number(tasaGuardada) > 0) {
    EstadoApp.tasaDia = Number(tasaGuardada);
    if (inputTasa) inputTasa.value = EstadoApp.tasaDia;
  }
}

function configurarEventosBarraSuperior() {
  const inputTasa = document.getElementById('tasa-dia-global');
  const btnSalir = document.getElementById('btn-cerrar-sesion');

  if (inputTasa) {
    inputTasa.addEventListener('change', () => {
      const nueva = Number(inputTasa.value);
      if (nueva > 0) {
        EstadoApp.tasaDia = nueva;
        localStorage.setItem('qg_tasa_dia', String(nueva));
        if (typeof actualizarPreviewsMoneda === 'function') {
          actualizarPreviewsMoneda();
        }
      }
    });
  }

  if (btnSalir) {
    btnSalir.addEventListener('click', () => {
      EstadoApp.usuario = null;
      EstadoApp.pinActual = '';
      if (EstadoApp.pollChatTimer) clearInterval(EstadoApp.pollChatTimer);
      document.getElementById('app-principal').classList.add('oculto');
      mostrarVista('vista-bienvenida');
    });
  }
}

function configurarEventosPestanas() {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tabName = btn.dataset.tab;
      activarPestana(tabName);
      cargarDatosDePestana(tabName);
    });
  });
}

function activarPestana(tabName) {
  EstadoApp.pestanaActiva = tabName;

  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('activa', b.dataset.tab === tabName);
  });

  document.querySelectorAll('.tab-contenido').forEach((sec) => {
    sec.classList.remove('activa');
  });

  const seccionActiva = document.getElementById(`tab-${tabName}`);
  if (seccionActiva) {
    seccionActiva.classList.add('activa');
  }

  if (EstadoApp.pollChatTimer) {
    clearInterval(EstadoApp.pollChatTimer);
    EstadoApp.pollChatTimer = null;
  }

  if (tabName === 'chat') {
    EstadoApp.pollChatTimer = setInterval(() => {
      if (typeof cargarMensajesChatActivos === 'function') {
        cargarMensajesChatActivos(true);
      }
    }, 6000);
  }
}

async function cargarDatosDePestana(tabName) {
  try {
    if (tabName === 'panel') {
      const res = await llamarBackendGET({
        action: 'obtenerDashboard',
        ...obtenerCredencialesActivas()
      });
      if (res.status === 'ok') {
        EstadoApp.dashboardCache = res.datos;
        if (typeof renderizarDashboard === 'function') renderizarDashboard(res.datos);
        if (typeof renderizarBloqueIA === 'function') renderizarBloqueIA('ia-panel', res.ia);
      }
    } else if (tabName === 'compras') {
      const [modRes, dashRes] = await Promise.all([
        llamarBackendGET({ action: 'obtenerModulo', modulo: 'compras', ...obtenerCredencialesActivas() }),
        llamarBackendGET({ action: 'obtenerDashboard', ...obtenerCredencialesActivas() })
      ]);
      if (modRes.status === 'ok' && typeof renderizarCompras === 'function') {
        renderizarCompras(modRes.datos);
        renderizarBloqueIA('ia-compras', modRes.ia);
      }
      if (dashRes.status === 'ok') EstadoApp.dashboardCache = dashRes.datos;
    } else if (tabName === 'ventas-rutas') {
      const [ventasRes, usrRes] = await Promise.all([
        llamarBackendGET({ action: 'obtenerModulo', modulo: 'ventas', ...obtenerCredencialesActivas() }),
        llamarBackendGET({ action: 'obtenerModulo', modulo: 'usuarios', ...obtenerCredencialesActivas() })
      ]);
      if (usrRes.status === 'ok') EstadoApp.usuariosCache = usrRes.datos || [];
      if (ventasRes.status === 'ok' && typeof renderizarVentas === 'function') {
        renderizarVentas(ventasRes.datos);
        renderizarBloqueIA('ia-ventas', ventasRes.ia);
      }
      if (typeof inicializarORefrescarMapa === 'function') {
        inicializarORefrescarMapa(EstadoApp.usuariosCache);
      }
    } else if (tabName === 'gastos') {
      const res = await llamarBackendGET({ action: 'obtenerModulo', modulo: 'gastos', ...obtenerCredencialesActivas() });
      if (res.status === 'ok' && typeof renderizarGastos === 'function') {
        renderizarGastos(res.datos);
        renderizarBloqueIA('ia-gastos', res.ia);
      }
    } else if (tabName === 'solicitudes') {
      const res = await llamarBackendGET({ action: 'obtenerModulo', modulo: 'solicitudes', ...obtenerCredencialesActivas() });
      if (res.status === 'ok' && typeof renderizarSolicitudes === 'function') {
        renderizarSolicitudes(res.datos);
        renderizarBloqueIA('ia-solicitudes', res.ia);
      }
    } else if (tabName === 'chat') {
      if (typeof prepararSelectorChat === 'function') await prepararSelectorChat();
      if (typeof cargarMensajesChatActivos === 'function') await cargarMensajesChatActivos(false);
    } else if (tabName === 'reclamos') {
      const res = await llamarBackendGET({ action: 'obtenerModulo', modulo: 'reclamos', ...obtenerCredencialesActivas() });
      if (res.status === 'ok' && typeof renderizarReclamos === 'function') {
        renderizarReclamos(res.datos);
        renderizarBloqueIA('ia-reclamos', res.ia);
      }
    } else if (tabName === 'contabilidad') {
      const dashRes = await llamarBackendGET({ action: 'obtenerDashboard', ...obtenerCredencialesActivas() });
      if (dashRes.status === 'ok') {
        EstadoApp.dashboardCache = dashRes.datos;
        if (typeof renderizarContabilidadYTop5 === 'function') renderizarContabilidadYTop5(dashRes.datos);
        if (typeof renderizarBloqueIA === 'function') renderizarBloqueIA('ia-contabilidad', dashRes.ia);
      }
    } else if (tabName === 'vehiculos') {
      const res = await llamarBackendGET({ action: 'obtenerModulo', modulo: 'incidentes', ...obtenerCredencialesActivas() });
      if (res.status === 'ok' && typeof renderizarIncidentesVehiculos === 'function') {
        renderizarIncidentesVehiculos(res.datos);
        renderizarBloqueIA('ia-vehiculos', res.ia);
      }
    } else if (tabName === 'usuarios') {
      const res = await llamarBackendGET({ action: 'obtenerModulo', modulo: 'usuarios', ...obtenerCredencialesActivas() });
      if (res.status === 'ok') {
        EstadoApp.usuariosCache = res.datos || [];
        if (typeof renderizarUsuariosYBloqueos === 'function') renderizarUsuariosYBloqueos(EstadoApp.usuariosCache);
      }
    }
  } catch (err) {
    console.error('Error al cargar pestaña:', err);
  }
}
