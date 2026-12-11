// Página del fotógrafo: elige fotos, se convierten en JPEG (máx. 4096 px, sin
// datos GPS) y se envían una a una a la función « fotografo » con el código del
// enlace. El código va tras « # » (el navegador no lo envía) y viaja en la
// cabecera X-Enlace, nunca en la dirección, para no quedar en los registros.
"use strict";

const LADO_MAX = 4096;
const CALIDAD = 0.9;
const EN_PARALELO = 2;
const TIPOS = { piso: "Piso", casa: "Casa", chalet: "Chalet", atico: "Ático", duplex: "Dúplex", estudio: "Estudio", local: "Local", oficina: "Oficina", terreno: "Terreno", garaje: "Garaje" };
const OPERACIONES = { venta: "en venta", alquiler: "en alquiler" };
const ERRORES = {
  formato: "Formato no compatible. Usa JPEG o PNG.",
  demasiado_grande: "Foto demasiado pesada.",
  tamano: "Foto demasiado pequeña (mín. 600 px).",
  enlace_no_valido: "El enlace ya no acepta fotos.",
  no_disponible: "El enlace todavía no está activo.",
  red: "Sin conexión. Reintenta.",
  lento: "Conexión lenta. Reintenta con mejor cobertura o wifi.",
  servidor: "Error del servidor. Reintenta.",
};

// Errores que no se arreglan reintentando la misma foto.
const REINTENTABLE = new Set(["red", "lento", "servidor"]);
const pendiente = (f) => f.estado === "espera" || (f.estado === "error" && REINTENTABLE.has(f.error));

const $ = (id) => document.getElementById(id);
const token = location.hash.slice(1);
const base = `${window.PORTINMO.funciones}/fotografo`;

let restantes = 0;
let cerrado = false;
const fotos = []; // { archivo, estado, error, li }

function mostrar(id) {
  for (const s of ["cargando", "invalido", "formulario"]) $(s).classList.toggle("oculto", s !== id);
}

async function iniciar() {
  if (!/^[0-9a-f]{64}$/.test(token)) return mostrar("invalido");
  try {
    const r = await fetch(base, { cache: "no-store", headers: { "x-enlace": token } });
    if (r.status === 503) $("motivo").textContent = "Este enlace todavía no está activo. Inténtalo de nuevo más tarde.";
    if (!r.ok) return mostrar("invalido");
    const d = await r.json();
    restantes = d.restantes;
    $("titulo").textContent = `${TIPOS[d.tipo] ?? "Inmueble"} ${OPERACIONES[d.operacion] ?? ""}${d.zona ? " · " + d.zona : ""}`;
    const fecha = new Date(d.expiraEn).toLocaleDateString("es-ES", { day: "numeric", month: "long" });
    $("subtitulo").textContent = `Fotos para ${d.agencia}. Puedes enviar ${restantes} fotos hasta el ${fecha}.`;
    mostrar("formulario");
  } catch {
    $("cargando").textContent = "Sin conexión. Recarga la página para reintentar.";
  }
}

function pintar() {
  const hechas = fotos.filter((f) => f.estado === "enviada").length;
  const pendientes = fotos.filter(pendiente).length;
  const enCurso = fotos.some((f) => f.estado === "preparando" || f.estado === "enviando");
  $("resumen").textContent = fotos.length
    ? `${hechas} de ${fotos.length} enviadas`
    : "Ninguna foto elegida";
  $("progreso").style.width = fotos.length ? `${(hechas / fotos.length) * 100}%` : "0";
  $("enviar").disabled = cerrado || enCurso || pendientes === 0;
  $("enviar").textContent = fotos.some((f) => f.estado === "error" && pendiente(f)) ? "Reintentar" : "Enviar fotos";
  for (const f of fotos) {
    const estado = f.li.querySelector(".estado");
    estado.textContent = {
      espera: "Lista", preparando: "Preparando…", enviando: "Enviando…", enviada: "Enviada ✓",
      error: ERRORES[f.error] ?? ERRORES.servidor,
    }[f.estado];
    estado.className = "estado" + (f.estado === "enviada" ? " ok" : f.estado === "error" ? " error" : "");
  }
}

function anadir(archivos) {
  for (const archivo of archivos) {
    if (!archivo.type.startsWith("image/") && !/\.(heic|heif)$/i.test(archivo.name)) continue;
    if (fotos.length >= restantes) break;
    const li = document.createElement("li");
    const img = document.createElement("img");
    img.alt = "";
    img.src = URL.createObjectURL(archivo);
    const nombre = document.createElement("span");
    nombre.className = "nombre";
    nombre.textContent = archivo.name;
    const estado = document.createElement("span");
    estado.className = "estado";
    li.append(img, nombre, estado);
    $("lista").append(li);
    fotos.push({ archivo, estado: "espera", error: null, li });
  }
  pintar();
}

// Dibujar en un lienzo quita los metadatos (GPS incluido) y respeta la
// orientación de la foto.
async function aJpeg(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(img.naturalWidth * escala);
    lienzo.height = Math.round(img.naturalHeight * escala);
    lienzo.getContext("2d").drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise((ok) => lienzo.toBlob(ok, "image/jpeg", CALIDAD));
    if (!blob) throw new Error("formato");
    return blob;
  } catch {
    throw new Error("formato");
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function enviarUna(f) {
  f.estado = "preparando";
  f.error = null;
  pintar();
  try {
    const jpeg = await aJpeg(f.archivo);
    f.estado = "enviando";
    pintar();
    let r;
    try {
      r = await fetch(base, { method: "POST", headers: { "content-type": "image/jpeg", "x-enlace": token }, body: jpeg });
    } catch {
      throw new Error("red");
    }
    if (r.ok) {
      f.estado = "enviada";
      return;
    }
    const d = await r.json().catch(() => ({}));
    if (r.status === 404 || r.status === 503) cerrado = true;
    throw new Error(d.error ?? "servidor");
  } catch (e) {
    f.estado = "error";
    f.error = e.message;
  } finally {
    pintar();
  }
}

async function enviarTodas() {
  const cola = fotos.filter(pendiente);
  const trabajador = async () => {
    while (cola.length && !cerrado) await enviarUna(cola.shift());
  };
  await Promise.all(Array.from({ length: EN_PARALELO }, trabajador));
  if (cerrado) $("subtitulo").textContent = "El enlace ya no acepta más fotos. Avisa a la agencia.";
  else if (fotos.length && fotos.every((f) => f.estado === "enviada" || !pendiente(f)) && fotos.some((f) => f.estado === "enviada"))
    $("subtitulo").textContent = "¡Listo! La agencia ya tiene tus fotos. Puedes cerrar esta página.";
}

$("archivos").addEventListener("change", (e) => {
  anadir(e.target.files);
  e.target.value = "";
});
const zona = $("zona");
zona.addEventListener("dragover", (e) => { e.preventDefault(); zona.classList.add("encima"); });
zona.addEventListener("dragleave", () => zona.classList.remove("encima"));
zona.addEventListener("drop", (e) => {
  e.preventDefault();
  zona.classList.remove("encima");
  anadir(e.dataTransfer.files);
});
$("enviar").addEventListener("click", enviarTodas);
window.addEventListener("beforeunload", (e) => {
  if (fotos.some((f) => f.estado === "enviando" || f.estado === "preparando")) e.preventDefault();
});

iniciar();
