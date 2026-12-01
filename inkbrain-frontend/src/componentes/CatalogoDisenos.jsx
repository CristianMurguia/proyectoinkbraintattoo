export default function CatalogoDisenos() {
  const disenos = [
    { id: 1, titulo: 'Dragón Tradicional', precio: '$2,500 MXN' },
    { id: 2, titulo: 'Rosa Minimalista', precio: '$900 MXN' },
  ];

  return (
    <section>
      <h2>Catálogo de Diseños</h2>
      <div>
        {disenos.map((d) => (
          <article key={d.id}>
            <h3>{d.titulo}</h3>
            <span>{d.precio}</span>
          </article>
        ))}
      </div>
    </section>
  );
}