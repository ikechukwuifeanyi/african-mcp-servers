// Sends requests to servers we do not control. The address is checked at the moment of connecting, so a name
// that points to a private network is refused even if it changes between two lookups.
import { lookup as dnsLookup } from "node:dns";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [["::", 96], ["64:ff9b::", 96], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) {
  blocked.addSubnet(net, bits, "ipv6");
}

/** Whether an IP address belongs to a private, local or reserved network. */
export function isPrivate(ip: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (mapped) return isPrivate(mapped);
  const family = isIP(ip);
  return family === 0 || blocked.check(ip, family === 4 ? "ipv4" : "ipv6");
}

const publicOnly: LookupFunction = (host, options, done) => {
  dnsLookup(host, { ...options, all: true }, (error, found) => {
    if (error) return done(error, "", 0);
    const safe = found.filter((a) => !isPrivate(a.address));
    const first = safe[0];
    if (!first) return done(new Error("private address refused"), "", 0);
    if (options.all) done(null, safe);
    else done(null, first.address, first.family);
  });
};

export interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

export interface SendOptions {
  /** Allow plain HTTP and private addresses. Only for a server on your own computer. */
  local?: boolean;
  timeoutMs?: number;
  maxBytes?: number;
  /** Stop reading once this says the text so far is enough. Event streams may never end by themselves. */
  enough?: (body: string) => boolean;
}

/** Sends one POST. Follows up to three redirects that keep the method, checking every address again. */
export async function post(url: string, headers: Record<string, string>, body: string, options: SendOptions = {}): Promise<Reply> {
  let target = new URL(url);
  for (let hop = 0; ; hop++) {
    const reply = await postOnce(target, headers, body, options);
    const next = reply.headers["location"];
    if (![307, 308].includes(reply.status) || typeof next !== "string" || hop === 3) return reply;
    const moved = new URL(next, target);
    if (moved.origin !== target.origin) {
      headers = Object.fromEntries(Object.entries(headers).filter(([k]) => k.toLowerCase() !== "authorization"));
    }
    target = moved;
  }
}

function postOnce(url: URL, headers: Record<string, string>, body: string, options: SendOptions): Promise<Reply> {
  const { local = false, timeoutMs = 15_000, maxBytes = 5_000_000, enough } = options;
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    return Promise.reject(new Error("only https addresses are checked"));
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // Node skips the lookup when the host is already an IP address, so check that here.
  if (!local && isIP(host) && isPrivate(host)) return Promise.reject(new Error("private address refused"));

  return new Promise((resolve, reject) => {
    const send = url.protocol === "https:" ? httpsRequest : httpRequest;
    const req = send(url, {
      method: "POST",
      headers: { ...headers, "content-length": Buffer.byteLength(body) },
      ...(local ? {} : { lookup: publicOnly }),
    }, (res) => {
      const parts: Buffer[] = [];
      let size = 0;
      const finish = () => {
        clearTimeout(timer);
        resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(parts).toString("utf8") });
      };
      res.on("data", (part: Buffer) => {
        parts.push(part);
        size += part.length;
        if (size > maxBytes) {
          clearTimeout(timer);
          reject(new Error("answer too large"));
          return void req.destroy();
        }
        if (enough?.(Buffer.concat(parts).toString("utf8"))) {
          finish();
          req.destroy();
        }
      });
      res.on("end", finish);
      res.on("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
    const timer = setTimeout(() => req.destroy(new Error("no answer in time")), timeoutMs);
    req.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    req.end(body);
  });
}
