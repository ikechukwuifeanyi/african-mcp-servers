// Starts one of the small test servers on a fixed port: node test/serve.ts <style> <port>
import { start, type Style } from "./fake-server.ts";

const { url } = await start((process.argv[2] ?? "modern") as Style, Number(process.argv[3] ?? 4455));
console.log(url);
