// Revisa que las capas sigan cerradas (ver docs/ARQUITECTURA.md):
// las pantallas, acciones, rutas y componentes (src/app, src/components) no
// consultan tablas directamente; eso vive en src/lib. Uso: npm run capas
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const CARPETAS = ["src/app", "src/components"];
const PROHIBIDO = [
  { re: /\.from\(\s*["'`]/, motivo: "consulta una tabla (.from)" },
  { re: /\.rpc\(\s*["'`]/, motivo: "llama una función de la base (.rpc)" },
];

function archivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? archivos(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

const fallas = [];
for (const f of CARPETAS.flatMap(archivos)) {
  readFileSync(f, "utf8")
    .split("\n")
    .forEach((linea, i) => {
      for (const { re, motivo } of PROHIBIDO) if (re.test(linea)) fallas.push(`${f}:${i + 1}  ${motivo}`);
    });
}

if (fallas.length) {
  console.error("Capas abiertas: mueve esta lógica a src/lib (capa de negocio).\n");
  console.error(fallas.join("\n"));
  process.exit(1);
}
console.log("Capas en orden: src/app y src/components no tocan la base directamente.");
