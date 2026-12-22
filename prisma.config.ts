import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Not env(): that throws when unset, which would break `npm install` before .env exists.
    url: process.env.DATABASE_URL ?? "",
  },
});
