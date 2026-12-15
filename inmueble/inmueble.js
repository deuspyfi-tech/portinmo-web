// Página pública de un inmueble (destino del QR del cartel de escaparate).
// Lee los datos de la función « pagina-inmueble » con el código tras « # ».
"use strict";

const TIPOS = { piso: "Piso", atico: "Ático", casa: "Casa", duplex: "Dúplex", local: "Local", terreno: "Terreno" };
const OPERACIONES = { venta: "en venta", alquiler: "en alquiler" };
const $ = (id) => document.getElementById(id);
const token = location.hash.slice(1);

function elemento(etiqueta, texto, clase) {
  const e = document.createElement(etiqueta);
  if (texto != null) e.textContent = texto;
  if (clase) e.className = clase;
  return e;
}

// Solo enlaces http(s), tel y wa.me construidos aquí: nada del servidor se
// inserta como HTML.
function enlace(texto, href, secundario) {
  const a = elemento("a", texto, "boton" + (secundario ? " secundario" : ""));
  a.href = href;
  a.rel = "noopener noreferrer";
  if (href.startsWith("http")) a.target = "_blank";
  return a;
}

function webSegura(web) {
  try {
    const u = new URL(/^https?:\/\//i.test(web) ? web : `https://${web}`);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

function mostrar(id) {
  for (const s of ["cargando", "invalido", "ficha"]) $(s).classList.toggle("oculto", s !== id);
}

function pintar(d) {
  const titulo = d.anuncio?.tituloEs ||
    `${TIPOS[d.tipo] ?? "Inmueble"} ${OPERACIONES[d.operacion] ?? ""}`.trim();
  document.title = titulo;
  $("titulo").textContent = titulo;
  $("lugar").textContent = [d.zona, d.municipio].filter(Boolean).join(", ");
  $("vendido").classList.toggle("oculto", !d.vendido);
  if (d.precio != null)
    $("precio").textContent = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 0 })
      .format(d.precio) + (d.operacion === "alquiler" ? " /mes" : "");

  $("agencia").textContent = d.agencia.nombre;
  if (d.agencia.logo?.startsWith("data:image/")) {
    $("logo").src = d.agencia.logo;
    $("logo").classList.remove("oculto");
  }

  for (const f of d.fotos) {
    const fig = elemento("figure");
    const img = elemento("img");
    img.src = f.url;
    img.alt = "";
    img.loading = "lazy";
    fig.append(img);
    if (f.ia) fig.append(elemento("figcaption", "Imagen modificada con IA"));
    $("galeria").append(fig);
  }
  if (d.fotos.some((f) => f.ia))
    $("aviso-ia").textContent = "Algunas imágenes han sido modificadas con inteligencia artificial; se muestra también la foto original de esas estancias.";

  const cifras = [
    d.superficie && `${d.superficie} m²`,
    d.habitaciones != null && `${d.habitaciones} hab.`,
    d.banos != null && `${d.banos} baño${d.banos === 1 ? "" : "s"}`,
    d.planta && `Planta ${d.planta}`,
  ].filter(Boolean);
  for (const c of cifras) $("cifras").append(elemento("li", c));

  const extras = [
    d.terraza && `Terraza ${d.terraza} m²`, d.ascensor && "Ascensor", d.piscina && "Piscina",
    d.garaje && "Garaje", d.trastero && "Trastero", d.aire && "Aire acondicionado",
  ].filter(Boolean);
  for (const c of extras) $("extras").append(elemento("li", c));

  $("energia").textContent =
    d.certificado === "tramite" ? "Certificado energético: en trámite"
    : d.certificado === "exento" ? "Certificado energético: exento"
    : d.consumo ? `Certificado energético: consumo ${d.consumo}${d.emisiones ? ` · emisiones ${d.emisiones}` : ""}`
    : "";

  if (d.anuncio?.descripcionEs) {
    $("bloque-descripcion").classList.remove("oculto");
    $("descripcion").textContent = d.anuncio.descripcionEs;
    if (d.anuncio.descripcionEn) {
      $("idiomas").classList.remove("oculto");
      for (const b of $("idiomas").querySelectorAll("button"))
        b.addEventListener("click", () => {
          const en = b.dataset.idioma === "en";
          $("descripcion").textContent = en ? d.anuncio.descripcionEn : d.anuncio.descripcionEs;
          $("titulo").textContent = (en && d.anuncio.tituloEn) || titulo;
          for (const o of $("idiomas").querySelectorAll("button")) o.classList.toggle("activo", o === b);
        });
    }
  }

  const tel = d.agencia.telefono?.replace(/[^\d+]/g, "");
  if (tel) {
    $("contacto").append(enlace("Llamar", `tel:${tel}`));
    const wa = tel.replace(/^\+/, "").replace(/^(?!34)(\d{9})$/, "34$1");
    const texto = encodeURIComponent(`Hola, me interesa: ${titulo}`);
    $("contacto").append(enlace("WhatsApp", `https://wa.me/${wa}?text=${texto}`, true));
  }
  if (d.agencia.email && /^[^\s@<>"]+@[^\s@<>"]+$/.test(d.agencia.email))
    $("contacto").append(enlace("Email", `mailto:${d.agencia.email}?subject=${encodeURIComponent(titulo)}`, true));
  const web = d.agencia.web && webSegura(d.agencia.web);
  if (web) $("contacto").append(enlace("Web", web, true));

  // Formulaire de demande : pas pour un bien vendu ou retiré (« formulario »
  // absent d'une ancienne version de la fonction : seulement « vendido »).
  if (d.formulario ?? !d.vendido) prepararDemanda(d.agencia, token);

  mostrar("ficha");
}

async function iniciar() {
  if (!/^[0-9a-f]{64}$/.test(token)) return mostrar("invalido");
  try {
    const r = await fetch(`${window.PORTINMO.funciones}/pagina-inmueble`, { cache: "no-store", headers: { "x-enlace": token } });
    if (!r.ok) return mostrar("invalido");
    pintar(await r.json());
  } catch {
    $("cargando").textContent = "Sin conexión. Recarga la página para reintentar.";
  }
}

iniciar();
