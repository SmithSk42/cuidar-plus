// Progresso de registros, não um indicador de adesão clínica.
export function resumirCuidados(rotinas, medicamentos, podeVerMedicamentos = true) {
  const remedios = podeVerMedicamentos ? medicamentos : [];
  const comExercicios = rotinas.filter(r => (r.itens?.length || 0) > 0);
  const totalExercicios = comExercicios.reduce((n, r) => n + r.itens.length, 0);
  const exerciciosRegistrados = comExercicios.reduce((n, r) => n + (r.checkin_id ? r.itens.length : 0), 0);
  const medicamentosRegistrados = remedios.filter(m => Boolean(m.registro_situacao)).length;
  const total = totalExercicios + remedios.length;
  const registrados = exerciciosRegistrados + medicamentosRegistrados;
  return {
    total, registrados, percentual: total ? Math.round(registrados * 100 / total) : 0,
    medicamentos: remedios.length, medicamentosPendentes: remedios.length - medicamentosRegistrados,
    exercicios: totalExercicios, exerciciosPendentes: totalExercicios - exerciciosRegistrados,
    checkins: comExercicios.length, checkinsPendentes: comExercicios.filter(r => !r.checkin_id).length,
    proximoMedicamento: remedios.find(m => !m.registro_situacao) || null,
  };
}

export function chaveRascunho(data, pacienteId, rotinaId) {
  return `${data || ''}:${pacienteId || ''}:${rotinaId || ''}`;
}
