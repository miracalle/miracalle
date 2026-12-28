export const metadata = { title: "Página no disponible | Miracalle" };
export default function Missing() {
  return (
    <section className="intro">
      <p className="eyebrow">Error 404</p>
      <h1>Página no disponible</h1>
      <p className="lead">La dirección puede ser incorrecta o el contenido se retiró.</p>
      <a className="btn" href="/">
        Volver a Miracalle
      </a>
    </section>
  );
}
