import { describe, it, expect } from 'vitest';
import { buscarChoque, estimarDuracionHoras, opcionesDeHorario, ordenarPorFecha } from './agenda';

const cita = (extra) => ({ id: 1, tatuador_id: 1, fecha: '2030-01-10', hora: '14:00', duracion_horas: 2.5, estado: 'Pendiente', ...extra });

describe('agenda del tatuador', () => {
  it('detecta choques por horario cruzado, no solo por hora igual', () => {
    const citas = [cita()]; // 14:00 a 16:30
    expect(buscarChoque(citas, { tatuador_id: 1, fecha: '2030-01-10', hora: '14:00', duracion_horas: 1 })).toBeTruthy();
    expect(buscarChoque(citas, { tatuador_id: 1, fecha: '2030-01-10', hora: '15:00', duracion_horas: 1 })).toBeTruthy();
    expect(buscarChoque(citas, { tatuador_id: 1, fecha: '2030-01-10', hora: '12:00', duracion_horas: 3 })).toBeTruthy();
    expect(buscarChoque(citas, { tatuador_id: 1, fecha: '2030-01-10', hora: '16:30', duracion_horas: 2 })).toBeNull();
    expect(buscarChoque(citas, { tatuador_id: 1, fecha: '2030-01-10', hora: '11:00', duracion_horas: 3 })).toBeNull();
  });

  it('ignora otros tatuadores, citas canceladas/rechazadas y la propia cita', () => {
    const propuesta = { tatuador_id: 1, fecha: '2030-01-10', hora: '14:00', duracion_horas: 2 };
    expect(buscarChoque([cita({ tatuador_id: 2 })], propuesta)).toBeNull();
    expect(buscarChoque([cita({ estado: 'Cancelada' })], propuesta)).toBeNull();
    expect(buscarChoque([cita({ estado: 'Rechazada' })], propuesta)).toBeNull();
    expect(buscarChoque([cita({ estado: 'Reagendada' })], propuesta)).toBeTruthy();
    expect(buscarChoque([cita()], propuesta, 1)).toBeNull();
  });

  it('marca horarios ocupados, pasados y sin fecha', () => {
    const ahora = new Date(2030, 0, 10, 12, 0);
    const opciones = opcionesDeHorario({ citas: [cita()], tatuador_id: 1, fecha: '2030-01-10', duracion_horas: 2.5, ahora });
    expect(opciones.map((o) => [o.value, o.motivo])).toEqual([
      ['11:00', 'Ya pasó'], ['14:00', 'Ocupado'], ['16:30', null], ['18:30', null],
    ]);
    expect(opcionesDeHorario({ citas: [], tatuador_id: 1, fecha: '', duracion_horas: 2 }).every((o) => o.disabled)).toBe(true);
  });

  it('estima la duración y ordena por fecha', () => {
    expect(estimarDuracionHoras(15)).toBe(2.5);
    expect(estimarDuracionHoras(80)).toBe(6);
    expect(ordenarPorFecha([cita({ id: 2, fecha: '2030-02-01' }), cita({ id: 3, hora: '11:00' })]).map((c) => c.id)).toEqual([3, 2]);
  });
});
