import { fileURLToPath } from "node:url";
export default { test: { env: { TERMINAL_MOCK: "1" } }, resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } } };
