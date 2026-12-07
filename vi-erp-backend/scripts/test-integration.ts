/**
 * Pruebas de integración fiscales contra un PostgreSQL real (plan, fase 1, paso 1).
 *
 *   TEST_DATABASE_URL=postgresql://usuario:clave@localhost:5432/vierp_test npm run test:integration
 *
 * Crea un esquema temporal (`fiscal_it_<marca>`), le aplica todas las migraciones, corre
 * `tests/integration/*.test.ts` y borra el esquema al final. No toca el esquema de la URL.
 * Se niega a correr si TEST_DATABASE_URL apunta a la misma base que DATABASE_URL.
 */
import { spawnSync } from "child_process";
import { readdirSync } from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const SCHEMA_PRISMA = "src/infrastructure/database/prisma/schema.prisma";

function baseDe(url: string) {
  const u = new URL(url);
  return `${u.hostname}:${u.port || "5432"}${u.pathname}`;
}

async function main() {
  const base = process.env.TEST_DATABASE_URL;
  if (!base) {
    console.error("Defina TEST_DATABASE_URL con una base PostgreSQL de pruebas.");
    process.exit(1);
  }
  if (process.env.DATABASE_URL && baseDe(process.env.DATABASE_URL) === baseDe(base)) {
    console.error("TEST_DATABASE_URL apunta a la misma base que DATABASE_URL: use una base de pruebas aparte.");
    process.exit(1);
  }

  const esquema = `fiscal_it_${Date.now()}`;
  const url = new URL(base);
  url.searchParams.set("schema", esquema);
  const env = { ...process.env, DATABASE_URL: url.toString() };

  const archivos = readdirSync(path.join("tests", "integration"))
    .filter((f) => f.endsWith(".test.ts"))
    .map((f) => path.join("tests", "integration", f));

  let estado = 1;
  try {
    const migrar = spawnSync("npx", ["prisma", "migrate", "deploy", `--schema=${SCHEMA_PRISMA}`], { env, stdio: "inherit" });
    if (migrar.status !== 0) throw new Error("Fallaron las migraciones");
    const pruebas = spawnSync("npx", ["tsx", "--test", "--test-concurrency=1", ...archivos], { env, stdio: "inherit" });
    estado = pruebas.status ?? 1;
  } finally {
    const limpieza = new PrismaClient({ datasources: { db: { url: base } } });
    await limpieza.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${esquema}" CASCADE`);
    await limpieza.$disconnect();
  }
  process.exit(estado);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
