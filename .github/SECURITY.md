# Security

## A problem in this project
[Report it privately on GitHub](https://github.com/ikechukwuifeanyi/african-mcp-servers/security/advisories/new). Please don't open a public issue. Say what you did and what happened. We aim to answer within 7 days.

These matter most:
- a way to make the checker reach a private network, or use a tool
- text from a server that runs as code on the website, or acts as a command in a workflow
- a way to change the saved data or the website without a review

The newest release gets fixes.

## A problem in a listed server
Tell the people who make it. Its page links to them. If a server here is being used to harm people, [tell us privately](https://github.com/ikechukwuifeanyi/african-mcp-servers/security/advisories/new) and we will take it off the list while we look.

## How this project protects itself
- The checker connects only to public addresses over https, checks the address again at the moment of connecting, and stops at 15 seconds or 5 MB.
- Pages escape all outside text and allow no inline scripts.
- The published data gives the names of tools and leaves out their descriptions, because an assistant could take them as instructions.
- Workflows have the least permission they need and use actions pinned to an exact commit.
