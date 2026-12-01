import { useEffect, useState } from 'react';

export default function PerfilesTatuadores() {
  const [tatuadores, setTatuadores] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    fetch('http://localhost:8000/perfiles_tatuadores')
      .then((res) => res.json())
      .then((data) => {
        setTatuadores(data);
        setCargando(false);
      })
      .catch(() => setCargando(false));
  }, []);

  if (cargando) return <p>Cargando perfiles de tatuadores...</p>;

  return (
    <section>
      <h2>Tatuadores del Estudio</h2>
      <ul>
        {tatuadores.map((t) => (
          <li key={t.id}>
            <strong>{t.nombre}</strong> — Estilo: {t.especialidad}
          </li>
        ))}
      </ul>
    </section>
  );
}