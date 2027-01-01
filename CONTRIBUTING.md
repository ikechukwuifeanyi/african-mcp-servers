# Contributing

Thank you for helping. The most useful thing you can give is a server we missed, or a correction to one we have.

## Add a server

It belongs here if it serves people in an African country: a local payment company, a national law library, a local language. It must have public code, or a hosted address and a page that explains it.

The easy way is the [short form](https://github.com/ikechukwuifeanyi/african-mcp-servers/issues/new?template=suggest.yml). To do it yourself:

**1. Add one file** to `servers/`, named with small letters and hyphens, such as `servers/ng-postcode.json`:

```json
{
  "name": "NG Postcode",
  "summary": "Checks Nigeria's new building-level postcodes and turns described addresses into them.",
  "countries": ["NG"],
  "purpose": "places",
  "maker": "Ada Okafor",
  "official": false,
  "money": "none",
  "repo": "owner/name"
}
```

| Field | What to write |
| --- | --- |
| `summary` | What it does, in one or two plain sentences. No praise |
| `countries` | Two-letter codes. Use `[]` if it serves the whole continent |
| `purpose` | One of the purposes in [`src/servers.ts`](src/servers.ts) |
| `official` | `true` only if the organisation whose service or data it offers made it |
| `money` | `moves` if it can start, send or refund a payment, or place an order that costs money. `reads` if it can only see money. `none` if neither |
| `moneyNote` | What it can do with money. Needed unless `money` is `none` |
| `repo`, `endpoint`, `npm`, `pypi`, `website` | Those that exist. Give `repo` or `endpoint` at least |

Read the project's documentation and tools before you choose `money`. If you are not sure, choose the one that asks people to take more care, and say why in the pull request.

**2. Check it**, and write the files that are made from the list:

```bash
npm run validate
npm run list
```

**3. If it has a hosted address**, try it: `npm run check https://its-address.example/mcp`.

## Change the code

```bash
npm ci
npm run types
npm test
```

Keep these as they are:

- The checker reads tool lists. It never uses a tool.
- Text from a server, a registry or an issue is written by a stranger. Escape it on pages, and keep only plain words in comments and logs.
- Nothing here says that a server is safe.
- No libraries at run time. Open an issue first if you think one is needed.

A change to a rule in `src/facts.ts` needs a test with a real tool name that it should catch, and one that it should leave alone.

## Send it

Open a pull request with one change. Say what changed, why, and how it was tested.

**Sign your work.** `git commit -s` adds a line that says you wrote the change or have the right to share it. The full text is the [Developer Certificate of Origin](DCO). Forgot? `git rebase --signoff main` adds it to every commit on your branch. The email in that line becomes public, so use GitHub's private address if you prefer.

**AI tools are welcome.** Whoever merges a change should be able to understand it, so keep it clear and describe it in your own words, including the commit messages. The work is yours, so it carries your name rather than the tool's.

If you hear nothing for a week, leave a comment on the pull request.
