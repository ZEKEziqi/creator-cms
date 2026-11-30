import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
const password = randomBytes(32).toString("hex");
const values = [
  "POSTGRES_PASSWORD=" + password, "APP_ORIGIN=http://localhost:3000",
  "VIDEO_SOURCE=demo", "VIDEO_PROVIDER_URL=", "VIDEO_PROVIDER_TOKEN=",
  "DATABASE_URL=postgresql://creator:" + password + "@127.0.0.1:15432/creator_points",
  "REDIS_URL=redis://127.0.0.1:16379", "",
];
try { writeFileSync(".env", values.join("\n"), { flag: "wx", mode: 0o600 }); console.log("已生成本地 .env"); }
catch (error) { if (error.code !== "EEXIST") throw error; console.log("已有 .env，请检查其中的本地连接参数"); }
