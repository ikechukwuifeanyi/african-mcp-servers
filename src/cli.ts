import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { check } from "./check.ts";
import { loadServers } from "./servers.ts";

const HELP = `Usage: node src/cli.ts <command>

  check <address>   Read the tools of an MCP server and say what stands out
      --known <file>   Compare with the tools saved in this file
      --save           Save the tools to that file instead
      --local          Allow http and addresses on your own network
      --json           Print everything as JSON
      MCP_TOKEN        Environment variable sent as a bearer token

  validate          Check every file in servers/
  list              Write the list into README.md and .claude-plugin/
  collect           Run the daily check and save it in data/
  site              Build the website into public/
  discover          Print African servers in the MCP Registry that are not listed
  suggestion        Check the address in ISSUE_BODY, for new suggestions on GitHub
`;

async function main(): Promise<number> {
  const { positionals: [command, address], values } = parseArgs({
    allowPositionals: true,
    options: { known: { type: "string" }, save: { type: "boolean" }, local: { type: "boolean" }, json: { type: "boolean" }, help: { type: "boolean", short: "h" } },
  });
  if (values.help || !command) {
    console.log(HELP);
    return command || values.help ? 0 : 2;
  }

  if (command === "check") {
    if (!address) throw new Error("Give the address of a server");
    if (values.save && !values.known) throw new Error("--save needs --known <file>");
    const report = await check(address, {
      ...(values.local ? { local: true } : {}), ...(values.save ? { save: true } : {}),
      ...(values.known ? { known: values.known } : {}), ...(process.env["MCP_TOKEN"] ? { token: process.env["MCP_TOKEN"] } : {}),
    });
    console.log(values.json ? JSON.stringify(report.result, null, 2) : report.markdown);
    if (process.env["GITHUB_STEP_SUMMARY"]) appendFileSync(process.env["GITHUB_STEP_SUMMARY"], `## MCP server check\n\n${report.markdown}\n`);
    return report.ok ? 0 : 1;
  }

  if (command === "suggestion") {
    // The address comes from a stranger. check() refuses private addresses and prints only plain words.
    const url = /^### Hosted address\s+(https:\/\/[^\s<>"'`]+)\s*$/m.exec(process.env["ISSUE_BODY"] ?? "")?.[1];
    if (url) console.log(`Thank you. Here is what the address says today:\n\n${(await check(url)).markdown}`);
    return 0;
  }

  const { servers, problems } = loadServers();
  if (problems.length) {
    console.error(problems.join("\n"));
    return 1;
  }
  switch (command) {
    case "validate":
      console.log(`${servers.length} servers, all in order.`);
      return 0;
    case "list": {
      const files = await import("./readme.ts");
      files.updateReadme(servers);
      files.updateMarketplace(servers);
      return 0;
    }
    case "collect":
      await (await import("./collect.ts")).collect(servers);
      return 0;
    case "site":
      console.log(`Built ${(await import("./site/build.ts")).build(servers)} pages in public/`);
      return 0;
    case "discover":
      console.log((await (await import("./discover.ts")).unlisted(servers)).join("\n"));
      return 0;
    default:
      throw new Error(`There is no command called ${command}. Try --help.`);
  }
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 2;
}
