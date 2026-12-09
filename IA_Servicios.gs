/**
 * ============================================================================
 * IA_SERVICIOS.GS — AGENTE IA COMERCIAL (NIVEL GRATUITO + RESPALDO DETERMINÍSTICO)
 * ============================================================================
 */

function accionConsultarAgenteIA(data) {
  const pregunta = String(data.pregunta || '').trim();
  const contexto = data.contextoComercial || {};

  if (!pregunta) {
    return { ok: false, error: 'Escribe una consulta para el asistente.' };
  }

  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (apiKey) {
    try {
      const prompt = [
        'Responde de forma breve, clara y útil en español para un comprador.',
        'Usa únicamente la información comercial suministrada; si algo no está especificado, dilo con honestidad.',
        `Contexto comercial: ${JSON.stringify(contexto)}`,
        `Pregunta del comprador: ${pregunta}`
      ].join('\n');

      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        }),
        muteHttpExceptions: true
      });

      if (resp.getResponseCode() === 200) {
        const json = JSON.parse(resp.getContentText());
        const texto = json &&
          json.candidates &&
          json.candidates[0] &&
          json.candidates[0].content &&
          json.candidates[0].content.parts &&
          json.candidates[0].content.parts[0] &&
          json.candidates[0].content.parts[0].text;

        if (texto && String(texto).trim()) {
          return { ok: true, respuesta: String(texto).trim(), fuente: 'gemini' };
        }
      }
    } catch (_) {
      // Continúa al respaldo gratuito determinístico
    }
  }

  return {
    ok: true,
    respuesta: construirRespuestaRespaldoBackend(pregunta, contexto),
    fuente: 'catalogo_local'
  };
}

function construirRespuestaRespaldoBackend(pregunta, contexto) {
  const p = pregunta.toLowerCase();
  const rubros = Array.isArray(contexto.rubrosActivos) ? contexto.rubrosActivos : [];

  if (p.includes('origen') || p.includes('procedencia') || p.includes('de donde')) {
    const detalle = rubros.filter((r) => r.origen).map((r) => `${r.nombre}: ${r.origen}`).join(' | ');
    return contexto.origenProductos || detalle || 'Consulta la procedencia de cada lote directamente con el mediador.';
  }

  if (p.includes('tiempo') || p.includes('tarda') || p.includes('entrega')) {
    return contexto.tiemposEntrega || 'Los tiempos de entrega dependen de la ruta y zona del pedido.';
  }

  if (p.includes('proceso') || p.includes('despacho')) {
    return contexto.procesoDespacho || 'Se valida el pedido, se prepara/pesa el lote y se coordina la entrega en ruta.';
  }

  if (!rubros.length) {
    return 'No hay rubros activos configurados en este momento.';
  }

  const lista = rubros.map((r) => `${r.nombre} (${r.unidadVenta || 'unidad'}, ref. $${r.precioRefUsd || 0})`).join(', ');
  return `Rubros disponibles en ${contexto.comercio || 'el comercio'}: ${lista}.`;
}
