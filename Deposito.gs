/**
 * ============================================================================
 * SISTEMA DE GESTIÓN PARA MEDIADOR DE QUESO ARTESANAL (GUÁRICO)
 * ARCHIVO NUEVO: Deposito.gs (Cálculos de Depósito, Merma y Devoluciones)
 * ============================================================================
 */

function obtenerResumenDepositoComercial() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const comprasSheet = ss.getSheetByName('COMPRAS');
  const ventasSheet = ss.getSheetByName('VENTAS');
  const gastosSheet = ss.getSheetByName('GASTOS');

  const compras = comprasSheet && comprasSheet.getLastRow() > 1 ? comprasSheet.getDataRange().getValues() : [];
  const ventas = ventasSheet && ventasSheet.getLastRow() > 1 ? ventasSheet.getDataRange().getValues() : [];
  const gastos = gastosSheet && gastosSheet.getLastRow() > 1 ? gastosSheet.getDataRange().getValues() : [];

  const mapa = {};

  const asegurar = (nombreProd) => {
    const clave = String(nombreProd || 'Producto').trim();
    if (!mapa[clave]) {
      mapa[clave] = {
        producto: clave,
        comprado_kg: 0,
        vendido_kg: 0,
        disponible_kg: 0,
        total_invertido_usd: 0,
        total_costo_usd: 0,
        total_venta_usd: 0,
        merma_kg: 0,
        merma_usd: 0,
        ganancia_usd: 0
      };
    }
    return mapa[clave];
  };

  for (let i = 1; i < compras.length; i++) {
    const item = asegurar(compras[i][4]);
    const kg = Number(compras[i][5]) || 0;
    const totUsd = Number(compras[i][10]) || (kg * (Number(compras[i][6]) || 0));
    item.comprado_kg += kg;
    item.total_invertido_usd += totUsd;
  }

  for (let i = 1; i < ventas.length; i++) {
    const item = asegurar(ventas[i][6]);
    const kg = Number(ventas[i][7]) || 0;
    const totUsd = Number(ventas[i][13]) || (kg * (Number(ventas[i][8]) || 0));
    item.vendido_kg += kg;
    item.total_venta_usd += totUsd;
  }

  let totalInvertido = 0;
  let totalCosto = 0;
  let totalMermaKg = 0;
  let totalMermaUsd = 0;
  let gananciaBrutaTotal = 0;

  Object.keys(mapa).forEach((k) => {
    const m = mapa[k];
    const costoUnit = m.comprado_kg > 0 ? m.total_invertido_usd / m.comprado_kg : 0;
    m.disponible_kg = Number(Math.max(0, m.comprado_kg - m.vendido_kg).toFixed(2));
    m.total_costo_usd = Number((m.vendido_kg * costoUnit).toFixed(2));

    const difKg = m.comprado_kg > m.vendido_kg ? Number((m.comprado_kg - m.vendido_kg).toFixed(2)) : 0;
    m.merma_kg = difKg;
    m.merma_usd = Number((difKg * costoUnit).toFixed(2));
    m.ganancia_usd = Number((m.total_venta_usd - m.total_costo_usd).toFixed(2));

    m.comprado_kg = Number(m.comprado_kg.toFixed(2));
    m.vendido_kg = Number(m.vendido_kg.toFixed(2));
    m.total_invertido_usd = Number(m.total_invertido_usd.toFixed(2));
    m.total_venta_usd = Number(m.total_venta_usd.toFixed(2));

    totalInvertido += m.total_invertido_usd;
    totalCosto += m.total_costo_usd;
    totalMermaKg += m.merma_kg;
    totalMermaUsd += m.merma_usd;
    gananciaBrutaTotal += m.ganancia_usd;
  });

  let gastosTotal = 0;
  for (let i = 1; i < gastos.length; i++) {
    gastosTotal += Number(gastos[i][7]) || Number(gastos[i][5]) || 0;
  }

  return {
    total_invertido_usd: Number(totalInvertido.toFixed(2)),
    total_costo_usd: Number(totalCosto.toFixed(2)),
    merma_kg: Number(totalMermaKg.toFixed(2)),
    merma_usd: Number(totalMermaUsd.toFixed(2)),
    ganancia_usd: Number((gananciaBrutaTotal - gastosTotal).toFixed(2)),
    productos: Object.values(mapa)
  };
}
