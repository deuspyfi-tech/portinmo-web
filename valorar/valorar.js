// Formulario público « ¿Cuánto vale tu piso? » de una agencia (lote 5).
// Lee el nombre de la agencia y envía la solicitud a la función
// « valoracion-publica » con el código tras « # »; nada se guarda sin la
// casilla marcada. Los textos de la agencia se insertan como texto, nunca
// como HTML.
"use strict";

const $ = (id) => document.getElementById(id);
const token = location.hash.slice(1);
const URL_FUNCION = `${window.PORTINMO.funciones}/valoracion-publica`;
const TELEFONO = /^\+?[0-9 ().-]{6,24}$/;
const EMAIL =
  /^[^\s@<>"?&%,;/#[\]]+@[^\s@<>"?&%,;/#[\]]+\.[^\s@<>"?&%,;/#[\]]+$/;

const ERRORES = {
  direccion: "Escribe la dirección de la vivienda.",
  superficie: "Revisa los metros: solo un número, por ejemplo 85.",
  nombre: "Escribe tu nombre.",
  contacto: "Déjanos un teléfono o un e-mail para poder llamarte.",
  telefono: "Revisa el teléfono.",
  email: "Revisa el e-mail.",
  acepta: "Marca la casilla para que la agencia pueda contactarte.",
  no_disponible: "Este formulario ya no está activo.",
  demasiadas:
    "Se han enviado muchas solicitudes. Vuelve a intentarlo en un rato.",
  red: "Sin conexión. Vuelve a intentarlo.",
  otro: "No se ha podido enviar. Vuelve a intentarlo.",
};

function mostrar(id) {
  for (const s of ["cargando", "invalido", "ficha"])
    $(s).classList.toggle("oculto", s !== id);
}

function mostrarError(clave) {
  $("valorar-error").textContent = clave
    ? (ERRORES[clave] ?? ERRORES.otro)
    : "";
  $("valorar-error").classList.toggle("oculto", !clave);
}

function revisar(d) {
  if (d.direccion.length < 3) return "direccion";
  if (d.superficie && !/^\d{1,6}([.,]\d{1,2})?$/.test(d.superficie))
    return "superficie";
  if (!d.nombre) return "nombre";
  if (!d.telefono && !d.email) return "contacto";
  if (d.telefono && !TELEFONO.test(d.telefono)) return "telefono";
  if (d.email && !EMAIL.test(d.email)) return "email";
  if (!d.acepta) return "acepta";
  return null;
}

function pintar(agencia) {
  const nombre = agencia.nombre || "la agencia";
  $("agencia").textContent = agencia.nombre;
  if (agencia.logo?.startsWith("data:image/")) {
    $("logo").src = agencia.logo;
    $("logo").classList.remove("oculto");
  }
  $("acepta-texto").textContent =
    `Acepto que ${nombre} me llame o me escriba para darme una estimación del precio de mi vivienda.`;
  const via = [agencia.email, agencia.telefono].filter(Boolean).join(" o ");
  $("info-datos").textContent =
    `Tus datos los recibe ${nombre}, solo para preparar y comentarte la estimación. ` +
    `Puedes pedir que los borre en cualquier momento${via ? ` escribiendo a ${via}` : " contactando con la agencia"}.`;
  mostrar("ficha");
}

async function iniciar() {
  if (!/^[0-9a-f]{64}$/.test(token)) return mostrar("invalido");
  try {
    const r = await fetch(URL_FUNCION, {
      cache: "no-store",
      headers: { "x-enlace": token },
    });
    if (!r.ok) return mostrar("invalido");
    const { agencia } = await r.json();
    pintar(agencia);
  } catch {
    $("cargando").textContent = ERRORES.red;
  }
}

$("form-valorar").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;
  const campo = (n) => (form.elements[n].value || "").trim();
  const datos = {
    direccion: campo("direccion"),
    tipo: campo("tipo"),
    superficie: campo("superficie"),
    nombre: campo("nombre"),
    telefono: campo("telefono"),
    email: campo("email"),
    mensaje: campo("mensaje"),
    acepta: $("acepta").checked,
    web: form.elements.web.value,
  };
  const fallo = revisar(datos);
  if (fallo) return mostrarError(fallo);
  mostrarError(null);

  const boton = $("valorar-enviar");
  boton.disabled = true;
  try {
    const r = await fetch(URL_FUNCION, {
      method: "POST",
      cache: "no-store",
      headers: { "content-type": "application/json", "x-enlace": token },
      body: JSON.stringify(datos),
    });
    if (r.ok) {
      form.classList.add("oculto");
      $("valorar-ok").classList.remove("oculto");
      return;
    }
    const cuerpo = await r.json().catch(() => ({}));
    mostrarError(cuerpo.error === "sin_permiso" ? "acepta" : cuerpo.error);
  } catch {
    mostrarError("red");
  } finally {
    boton.disabled = false;
  }
});

iniciar();
