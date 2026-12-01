import { useState } from 'react';

export default function AgendarCita() {
  const [cliente, setCliente] = useState('');
  const [zona, setZona] = useState('');
  const [confirmado, setConfirmado] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (cliente && zona) setConfirmado(true);
  };

  return (
    <section>
      <h2>Agendar Nueva Cita</h2>
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Nombre del cliente"
          value={cliente}
          onChange={(e) => setCliente(e.target.value)}
        />
        <input
          type="text"
          placeholder="Zona del cuerpo"
          value={zona}
          onChange={(e) => setZona(e.target.value)}
        />
        <button type="submit">Reservar Cita</button>
      </form>
      {confirmado && <p>Cita registrada para {cliente}</p>}
    </section>
  );
}