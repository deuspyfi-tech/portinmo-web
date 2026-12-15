// Formulario « ¿Te interesa? Te llamamos » de la página de un inmueble
// (bloque 4). Envía la solicitud a la función « demanda-publica » con el
// código del enlace; nada se guarda sin la casilla marcada. Los textos de la
// agencia se insertan como texto, nunca como HTML.
"use strict";

const TELEFONO_DEMANDA = /^\+?[0-9 ().-]{6,24}$/;
const EMAIL_DEMANDA = /^[^\s@<>"?&%,;/#[\]]+@[^\s@<>"?&%,;/#[\]]+\.[^\s@<>"?&%,;/#[\]]+$/;

const ERRORES_DEMANDA = {
  nombre: "Escribe tu nombre.",
  contacto: "Déjanos un teléfono o un e-mail para poder contestarte.",
  telefono: "Revisa el teléfono.",
  email: "Revisa el e-mail.",
  acepta: "Marca la casilla para que la agencia pueda contactarte.",
  no_disponible: "Este inmueble ya no admite solicitudes.",
  demasiadas:
    "Se han enviado muchas solicitudes. Vuelve a intentarlo en un rato.",
  red: "Sin conexión. Vuelve a intentarlo.",
  otro: "No se ha podido enviar. Vuelve a intentarlo.",
};

function prepararDemanda(agencia, token) {
  const $ = (id) => document.getElementById(id);
  const form = $("form-demanda");
  const nombre = agencia.nombre || "la agencia";
  $("acepta-texto").textContent =
    `Acepto que ${nombre} me contacte sobre este inmueble.`;
  const via = [agencia.email, agencia.telefono].filter(Boolean).join(" o ");
  $("info-datos").textContent =
    `Tus datos los recibe ${nombre}, solo para responder a tu interés por este inmueble. ` +
    `Puedes pedir que los borre en cualquier momento${via ? ` escribiendo a ${via}` : " contactando con la agencia"}.`;
  $("demanda").classList.remove("oculto");

  const mostrarError = (clave) => {
    $("demanda-error").textContent =
      ERRORES_DEMANDA[clave] ?? ERRORES_DEMANDA.otro;
    $("demanda-error").classList.toggle("oculto", !clave);
  };

  function revisar(d) {
    if (!d.nombre) return "nombre";
    if (!d.telefono && !d.email) return "contacto";
    if (d.telefono && !TELEFONO_DEMANDA.test(d.telefono)) return "telefono";
    if (d.email && !EMAIL_DEMANDA.test(d.email)) return "email";
    if (!d.acepta) return "acepta";
    return null;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const campo = (n) => (form.elements[n].value || "").trim();
    const datos = {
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

    const boton = $("demanda-enviar");
    boton.disabled = true;
    try {
      const r = await fetch(`${window.PORTINMO.funciones}/demanda-publica`, {
        method: "POST",
        cache: "no-store",
        headers: { "content-type": "application/json", "x-enlace": token },
        body: JSON.stringify(datos),
      });
      if (r.ok) {
        form.classList.add("oculto");
        $("demanda-ok").classList.remove("oculto");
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
}
