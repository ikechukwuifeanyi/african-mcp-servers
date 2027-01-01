# Motor Park

**African MCP servers, checked every day.** See it at [ikechukwuifeanyi.github.io/african-mcp-servers](https://ikechukwuifeanyi.github.io/african-mcp-servers/).

[![ci](https://github.com/ikechukwuifeanyi/african-mcp-servers/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ikechukwuifeanyi/african-mcp-servers/actions/workflows/ci.yml)
[![daily](https://github.com/ikechukwuifeanyi/african-mcp-servers/actions/workflows/daily.yml/badge.svg)](https://github.com/ikechukwuifeanyi/african-mcp-servers/actions/workflows/daily.yml)

An MCP server lets an AI assistant use a real service, like a payment company or a court library. Many serve people in Nigeria, Kenya, Ghana and the rest of Africa, and they are hard to find. This project lists them and answers three questions about each one:

- What does it do, and who made it?
- Can it move money?
- Is it answering today, and have its tools changed?

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://ikechukwuifeanyi.github.io/african-mcp-servers/charts/downloads-dark.svg">
  <img src="https://ikechukwuifeanyi.github.io/african-mcp-servers/charts/downloads-light.svg" alt="A bar chart of the most downloaded African MCP servers in the last 30 days" width="720">
</picture>

Being listed does not mean a server is safe. No one here has tested these servers for security.

[The servers](#the-servers) | [Check your own server](#check-your-own-server) | [How it works](#how-it-works) | [Use the list](#use-the-list-in-your-app) | [Add a server](CONTRIBUTING.md)

## Check your own server

The checker works on any MCP server. It reads the tool list, says what stands out, and never uses a tool. You need Node 22.18 or newer, and nothing else.

```bash
git clone https://github.com/ikechukwuifeanyi/african-mcp-servers
cd african-mcp-servers
node src/cli.ts check https://your-server.example/mcp
```

A hosted server can change its tools at any time, and assistants that trust it will use the new ones. To notice, save the tools you agreed to and check against them in GitHub Actions:

```bash
node src/cli.ts check https://your-server.example/mcp --known mcp-tools.json --save
```

```yaml
- uses: ikechukwuifeanyi/african-mcp-servers@v1
  with:
    url: https://your-server.example/mcp
    known: mcp-tools.json
```

The step fails when a tool is added, removed or rewritten, and the summary says which one.

## How it works

Everything runs on GitHub: the list, the daily check, the history and the website. There is no server to pay for.

```mermaid
flowchart LR
  list["servers/<br>one file each"] --> daily
  daily["Daily check<br>GitHub Actions"] --> data["data branch<br>one file each day"]
  hosted["Hosted servers<br>tool lists"] --> daily
  public["GitHub, npm, PyPI<br>public numbers"] --> daily
  data --> site["Website<br>GitHub Pages"]
  list --> site
```

| Part | What it does |
| --- | --- |
| [`servers/`](servers) | The list. One small file for each server, checked by rules on every change |
| [`src/mcp.ts`](src/mcp.ts) | Speaks MCP. It tries the 2026-07-28 version first and falls back to the older handshake |
| [`src/http.ts`](src/http.ts) | Sends the requests. It refuses private addresses, large answers and slow ones |
| [`src/facts.ts`](src/facts.ts) | Reads labels and names, and finds what changed since yesterday |
| [`src/collect.ts`](src/collect.ts) | The daily check |
| [`src/site/`](src/site) | The website and its charts |
| [`data` branch](https://github.com/ikechukwuifeanyi/african-mcp-servers/tree/data) | Every daily result, kept apart so that the code history stays readable |

There are no libraries to install to run it. TypeScript and its types are used only to check the code.

To work on it:

```bash
npm ci
npm test
npm run collect
npm run site
```

`npm run collect` uses the [GitHub command line tool](https://cli.github.com), signed in, and takes about a minute.

## Use the list in your app

Load every server at once. The files need no key and are updated once a day.

| Format | Address |
| --- | --- |
| Plain data, with today's result | [`api/servers.json`](https://ikechukwuifeanyi.github.io/african-mcp-servers/api/servers.json) |
| MCP Registry format, for apps that already read the registry | [`api/registry.json`](https://ikechukwuifeanyi.github.io/african-mcp-servers/api/registry.json) |
| Every change to a server's tools | [`feed.xml`](https://ikechukwuifeanyi.github.io/african-mcp-servers/feed.xml) |

In Claude Code, add the list once, then install the hosted servers you want:

```bash
claude plugin marketplace add ikechukwuifeanyi/african-mcp-servers
claude plugin install ghana-gov-guide@motor-park
```

## The servers

<!-- list: written by npm run list -->

### Nigeria

| Server | What it does | Money | |
| --- | --- | --- | --- |
| [African Mutual Funds](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/african-mutual-funds/) (official) | Gives Nigerian mutual fund returns and pension fund allocation, month by month. | Does not handle money | [Website](https://www.africanmutualfunds.com/) |
| [ALOC Station](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/aloc/) (official) | Serves past WAEC, JAMB, NECO and Post-UTME questions, with the curriculum and worked answers. | Does not handle money | [Code](https://github.com/MaSSTeck/aloc-mcp-server) |
| [Central Bank of Nigeria](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/cbn/) | Finds Central Bank of Nigeria circulars and published data. | Does not handle money | [Code](https://github.com/Zfinix/cbn_mcp) |
| [Chowdeck](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/chowdeck/) | Finds food and groceries on Chowdeck, builds a cart, places the order and tracks the delivery. | Can move or spend money | [Code](https://github.com/thathman/chowdeck-mcp) |
| [Harmattan](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/harmattan/) (official) | Checks FHIR health records against the standard and real Nigerian situations, and gives the fix. Works offline. | Does not handle money | [Code](https://github.com/harmattan-fhir/harmattan) |
| [Monnify](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/monnify/) (official) | Accepts payments, manages virtual accounts and checks identities through Monnify. | Can move or spend money | [Code](https://github.com/Monnify/mcp-server) |
| [Mono open banking](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/mono-banking/) | Reads linked Nigerian bank accounts through Mono, checks account names and starts payments. | Can move or spend money | [Code](https://github.com/sin4ch/mono-mcp) |
| [My Insure Bank](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/my-insure-bank/) (official) | Compares insurance quotes from Nigerian insurers and gives a link for buying the policy. | Does not handle money | [Code](https://github.com/ignitesolutions-op/mib-mcp) |
| [Naija Faker](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/naija-faker/) | Makes invented Nigerian names, addresses and phone numbers for testing software. | Does not handle money | [Code](https://github.com/kodegrenade/naija-faker-mcp) |
| [NG Flood](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ng-flood/) | Checks Google's river flood forecast for any place in Nigeria. Research software, not an official warning. | Does not handle money | [Code](https://github.com/Adeniyikayodee/ng-flood) |
| [NG Postcode](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ng-postcode/) | Checks Nigeria's new building-level postcodes and turns described addresses into them. | Does not handle money | [Code](https://github.com/Adeniyikayodee/ng-postcode) |
| [Nigeria data protection](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ndpa-reference/) (official) | Looks up the Nigeria Data Protection Act 2023 and its 2025 directive, including deadlines. | Does not handle money | [Code](https://github.com/NijTeck/estreat-ndpa-mcp) |
| [Nigeria MCP](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/nigeria-data/) (official) | Twelve small servers for Nigerian data: states and LGAs, exchange rates, health facilities, trade, sanctions and more. | Does not handle money | [Code](https://github.com/wycord/nigeria-mcp) |
| [Nomba](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/nomba/) | Checks balances and transactions in Nomba, and can pay people, buy airtime and settle bills when you allow it. | Can move or spend money | [Code](https://github.com/NombaOSS/nomba-mcp) |
| [PlotWeaver](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/plotweaver/) (official) | Creates speech, transcripts, translations and dubbing in Yoruba, Hausa, Igbo, Pidgin and other languages. | Does not handle money | [Code](https://github.com/PlotweaverAI/Plotweaver-mcp-docs) |
| [Ufriends](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ufriends/) (official) | Helps developers use the Ufriends API for airtime, data, bills and identity checks. | Can move or spend money | [Code](https://github.com/UFriends-IT/mcp) |

### Kenya

| Server | What it does | Money | |
| --- | --- | --- | --- |
| [Daraja documentation](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/daraja-docs/) | Searches a saved copy of Safaricom's M-Pesa API documentation. | Does not handle money | [Code](https://github.com/JacksCodeVault/mpesa-daraja-mcp) |
| [Kenya Health](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/kenya-health/) | Works out SHIF contributions and explains maternal care visits and health rights. Experimental, with a small facility sample. | Does not handle money | [Code](https://github.com/gabrielmahia/kenya-health-mcp) |
| [Kenya Law](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/kenya-law/) | Finds judgments, legislation, cause lists and Gazette notices from Kenya Law. | Does not handle money | [Code](https://github.com/Verantu-Labs/kenya-law-mcp) |
| [Kenya licence check](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/kenya-licence-check/) (official) | Checks whether a loan app, payment provider or SACCO is in the Kenyan regulator's own list. | Does not handle money | [Code](https://github.com/africanmarketos591/mvr-framework) |
| [Kenya public data](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/kenya-public-data/) | Reads public records on counties, institutions, health facilities, budgets and tenders. | Does not handle money | [Code](https://github.com/devstephenke-sys/kenya-mcp) |
| [KRA eTIMS](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/kra-etims/) | Gives coding agents the rules, schemas and error codes for Kenya's electronic tax invoices. | Does not handle money | [Code](https://github.com/JacksCodeVault/kra-etims-mcp) |
| [M-Pesa and Africa's Talking](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/mpesa/) | Requests and checks M-Pesa payments, and sends SMS and airtime. | Can move or spend money | [Code](https://github.com/gabrielmahia/mpesa-mcp) |
| [M-Pesa Daraja Agent Kit](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/mpesa-agent-kit/) | Calls Safaricom's M-Pesa API, and teaches coding agents how to use it well. | Can move or spend money | [Code](https://github.com/Mr-Macharia/mpesa-daraja-skills-and-mcp) |
| [Msingi](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/msingi/) (official) | Turns the records of Kenya's Parliament into searchable debates, members, bills and topics. | Does not handle money | [Code](https://github.com/mwananchi-tech/msingi) |
| [Safaricom Daraja for PHP](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/daraja-php/) | Connects to M-Pesa for customer payments, payouts, balances and transaction checks. | Can move or spend money | [Code](https://github.com/Meshhack/safaricom-daraja-mcp) |

### Ghana

| Server | What it does | Money | |
| --- | --- | --- | --- |
| [Ghana Data](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ghana-data/) | Reads the Ghana Stock Exchange, Bank of Ghana, Ghana Statistical Service and IMF figures for Ghana. | Does not handle money | [Code](https://github.com/epigos/ghana-data-mcp) |
| [Ghana driving](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ghana-driving/) (official) | Gives speed limits, road fines and nearby speed camera counts in Ghana. | Does not handle money | [Website](https://traffialert.com/) |
| [Ghana Health Access](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ghana-health-access/) | Answers how far the nearest hospital or clinic is, using OpenStreetMap. | Does not handle money | [Code](https://github.com/frank-osei/ghana-health-access-mcp) |
| [Ghana in numbers](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ghana-numbers/) (official) | Counts people by place, age, sex and schooling from Ghana's 2021 census. | Does not handle money | [Website](https://kwekuanansi.ai/plugins) |
| [Ghana public services guide](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ghana-gov-guide/) (official) | Gives the steps, documents and fees for public services in Ghana, and checks agency web addresses. | Does not handle money | [Website](https://kwekuanansi.ai/plugins) |
| [Ghana Search](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ghana-search/) (official) | Searches Ghanaian government, university and legal sources and returns the original pages and PDFs. | Does not handle money | [Code](https://github.com/GhanaOpenAI/ghana-search) |
| [Ghana Translate](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ghana-translate/) (official) | Translates short text between English and Twi, Ewe or Ga, using Khaya. | Does not handle money | [Website](https://kwekuanansi.ai/plugins) |
| [GhanaPost GPS](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ghanapost-gps/) | Turns a GhanaPost GPS address into a location. | Does not handle money | [Code](https://github.com/kreativwiz1/GhanaPostGPS-MCP) |

### Egypt

| Server | What it does | Money | |
| --- | --- | --- | --- |
| [Egypt electronics parts](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/egypt-parts/) | Searches 21 Egyptian electronics shops at once and prices a whole parts list. | Does not handle money | [Code](https://github.com/AhmedShaalan/Egypt-Electronics-Parts-Search) |
| [Egypt property prices](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/egypt-property/) (official) | Gives the median asking price per square metre and current listings in Egypt. | Does not handle money | [Website](https://www.retalista.com/mcp) |
| [Egyptian ID reader](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/egyptian-id-ocr/) | Reads the details on an Egyptian national ID card, entirely on your own computer. | Does not handle money | [Code](https://github.com/HassanSalama2001/Egyptian-National-ID-Open-Source) |
| [Egyptian law](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/egyptian-law/) | Opens Egyptian legislation article by article, in Arabic. An early version that no lawyer has checked yet. | Does not handle money | [Code](https://github.com/eboegy/egyptian-law-mcp) |
| [Thndr](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/thndr/) (official) | Connects to a Thndr investment account for the portfolio, orders and market data. | Can see money, not move it | [Website](https://docs.thndr.app/reference) |
| [Thndr community toolkit](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/thndr-community/) | Reads a Thndr portfolio, orders and market data, and manages watchlists and alerts. Not made by Thndr. | Can see money, not move it | [Code](https://github.com/armaaar/thndr-mcp) |

### South Africa

| Server | What it does | Money | |
| --- | --- | --- | --- |
| [Cape Town Open Data](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/cape-town-open-data/) | Queries the City of Cape Town's open data, from load shedding blocks to any published map layer. | Does not handle money | [Code](https://github.com/richardwooding/capetown-opendata-mcp) |
| [EskomSePush](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/eskomsepush/) | Gives the current load shedding stage and, on a paid plan, the schedule for an area. | Does not handle money | [Code](https://github.com/zukhanyendiki9-code/eskomsepush-mcp) |
| [Ozow](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ozow/) | Creates and tracks Ozow bank payment requests. | Can move or spend money | [Code](https://github.com/zerotaldev/ozow-mcp) |
| [PayFast](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/payfast/) | Looks up PayFast transactions and manages subscriptions and refunds. | Can move or spend money | [Code](https://github.com/jpbester/payfast-mcp) |
| [South African Acts](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/south-africa-law/) | Searches and opens the Acts published on South Africa's government website. | Does not handle money | [Code](https://github.com/pipeworx-io/mcp-south-africa-law) |
| [South African tenders](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/south-africa-tenders/) | Searches public tenders published by South Africa's National Treasury. | Does not handle money | [Code](https://github.com/pipeworx-io/mcp-south-africa-tenders) |

### Ethiopia

| Server | What it does | Money | |
| --- | --- | --- | --- |
| [BinaSmart](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/binasmart/) (official) | Books rides in Addis Ababa and finds places, jobs and tenders, in Amharic or English. | Can move or spend money | [Code](https://github.com/akembalo-svg/binasmart-mcp) |
| [EDACaP climate](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/edacap/) | Gives seasonal rainfall, temperature and crop yield forecasts for Ethiopian farmers. | Does not handle money | [Code](https://github.com/eagleisbatman/edacap-mcp-server) |
| [ethioMCP](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/ethiomcp/) | Analyses words in Ethiopian and Eritrean languages with established language tools. | Does not handle money | [Code](https://github.com/fodydev/ethioMCP) |
| [Fayda ID](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/fayda/) | Verifies people with Ethiopia's Fayda national ID, online or from the QR code. | Does not handle money | [Code](https://github.com/izzy-Ti/fayda-mcp) |

### Morocco

| Server | What it does | Money | |
| --- | --- | --- | --- |
| [Moroccan company register](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/morocco-companies/) (official) | Finds Moroccan companies and directors from notices in the Official Journal. | Does not handle money | [Code](https://github.com/jaridalik/jaridalik-mcp) |
| [Morocco public jobs](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/morocco-jobs/) (official) | Finds open public sector recruitment exams in Morocco, with past papers and salaries. | Does not handle money | [Website](https://www.wadifa-info.com/en/api) |
| [Morocco statistics](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/morocco-statistics/) | Reads the quarterly bulletin of Morocco's planning commission. | Does not handle money | [Code](https://github.com/pipeworx-io/mcp-morocco-hcp-statistics) |
| [Morocco's communes](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/morocco-communes/) | Gives the official codes, names, population and borders of Morocco's regions, provinces and communes. | Does not handle money | [Code](https://github.com/zkousama/morocco-communes) |

### Senegal

| Server | What it does | Money | |
| --- | --- | --- | --- |
| [African Speech Corpora](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/african-speech/) | Helps researchers choose speech recordings by measured quality, starting with Wolof. | Does not handle money | [Code](https://github.com/papasega/african-speech-mcp) |

### Tanzania

| Server | What it does | Money | |
| --- | --- | --- | --- |
| [CV Chap Chap](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/cv-chap-chap/) (official) | Checks a CV, explains what employers expect in different countries and finds jobs in Tanzania. | Does not handle money | [Website](https://www.cvchapchap.com/ai-connector) |

### Several countries

| Server | What it does | Money | |
| --- | --- | --- | --- |
| [Africa API](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/africa-api/) (official) | Gives economic, trade, election and policy data for all 54 African countries. | Does not handle money | [Code](https://github.com/africa-api/africa-api-mcp) |
| [Africa Compliance Data](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/africa-compliance/) (official) | Gives public holidays, VAT, withholding tax and filing deadlines for 54 African countries. | Does not handle money | [Website](https://africacompliancedata.com) |
| [Africa Pay](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/africa-pay/) (official) | Works out take-home pay and payroll deductions in Ghana, Kenya, Nigeria and South Africa. | Does not handle money | [Website](https://kwekuanansi.ai/plugins) |
| [Africa Payments](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/africa-payments/) | Brings M-Pesa, Paystack, MTN MoMo and other payment companies into one server. | Can move or spend money | [Code](https://github.com/kenyaclaw/africa-payments-mcp) |
| [Africa Scam Check](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/africa-scam-check/) (official) | Compares a message or call with known fraud patterns in Kenya and Nigeria, and says where to report it. | Does not handle money | [Website](https://kwekuanansi.ai/plugins) |
| [Africa's Talking airtime](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/africas-talking-airtime/) | Sends airtime through Africa's Talking and keeps a record of each top-up. | Can move or spend money | [Code](https://github.com/nasoma/africastalking-airtime-mcp) |
| [Africa's Talking by UsefulAPI](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/africas-talking/) | Sends SMS, airtime, mobile data and voice calls through Africa's Talking, and checks the balance. | Can move or spend money | [Code](https://github.com/m190/usefulapi-mcp) |
| [African Charter Researcher](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/african-charter/) | Searches decisions of the African Commission and the African Court on Human and Peoples' Rights. | Does not handle money | [Code](https://github.com/lszoszk/mcp-banjul) |
| [African Court cases](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/african-court/) | Finds cases and decisions of the African Court on Human and Peoples' Rights. | Does not handle money | [Code](https://github.com/pipeworx-io/mcp-african-court) |
| [African Money](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/african-money/) (official) | Works out take-home pay and mobile money fees, and gives central bank rates, for 12 African countries. | Does not handle money | [Website](https://mulabase.com/developers/) |
| [Afro.tools](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/afrotools/) (official) | Gives coding agents exact descriptions of African APIs, with working examples. | Does not handle money | [Code](https://github.com/afrotools/afrotools) |
| [Divisi](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/divisi/) (official) | Gives farmers planting dates, pest guides and market prices, and keeps farm and sales records. | Can see money, not move it | [Website](https://divisi.africa/connect-ai/) |
| [FeexPay documentation](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/feexpay-docs/) | Searches the documentation of FeexPay, a payment company in West and Central Africa. | Does not handle money | [Code](https://github.com/misterkante/feexpay-docs-mcp) |
| [Flutterwave](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/flutterwave/) | Creates payment links, charges customers, sends transfers and pays bills through the Flutterwave API. | Can move or spend money | [Code](https://github.com/bajoski34/mcp-flutterwave) |
| [Flutterwave, read only](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/flutterwave-readonly/) | Looks up Flutterwave transactions, transfers, settlements and wallet balances with your own key. | Can see money, not move it | [Code](https://github.com/shipofficial/flutterwave-mcp) |
| [FounderStack Africa](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/founderstack/) (official) | Finds startup tools, funding programmes and company profiles by country and sector. | Does not handle money | [Website](https://founderstackafrica.com/use-with-ai) |
| [Islam West Africa Collection](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/iwac/) (official) | Searches thousands of newspaper articles and publications on Islam in West Africa. | Does not handle money | [Code](https://github.com/fmadore/iwac-mcp-server) |
| [lomi.](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/lomi/) (official) | Connects to lomi., a payment company for West Africa. | Can move or spend money | [Website](https://lomi.africa) |
| [Mansa African Identity](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/mansa-identity/) (official) | Looks up African bank codes, account names, mobile networks, holidays and currencies. | Does not handle money | [Code](https://github.com/HeyZod/mansa-african-identity-mcp) |
| [Mansa African Markets](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/mansa-markets/) (official) | Gives share prices, indices and market movers from 13 African stock exchanges. | Does not handle money | [Code](https://github.com/HeyZod/mansa-african-markets-mcp) |
| [Mobility MCP Africa](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/mobility-africa/) | Offers one way for agents to search, book and track rides, which any ride company can plug into. | Can move or spend money | [Code](https://github.com/bamikalea/mobility-mcp-africa) |
| [PayLink](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/paylink/) (official) | Lets agents pay and get paid through several companies. M-Pesa is the African one that works today. | Can move or spend money | [Code](https://github.com/payelink/paylink) |
| [Paystack](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/paystack/) (official) | Reaches the whole Paystack API through a small set of tools, so an agent can look up an operation and then run it. | Can move or spend money | [Code](https://github.com/PaystackOSS/paystack-mcp-server) |
| [Paystack by UsefulAPI](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/paystack-usefulapi/) | Reads transactions, settlements and disputes in Paystack, and creates customers, checkouts and payment requests. | Can move or spend money | [Code](https://github.com/m190/usefulapi-mcp) |
| [Paystack, read only](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/paystack-readonly/) | Looks up payments, subscriptions and settlements in a live Paystack account, using a fixed list of read requests. | Can see money, not move it | [Code](https://github.com/pushthev1be/paystack-readonly-mcp) |
| [Rovv rides](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/rovv/) (official) | Estimates fares, books rides and follows trips in African cities. | Can move or spend money | [Website](https://rovvafrica.com) |
| [Trotro Guide](https://ikechukwuifeanyi.github.io/african-mcp-servers/servers/trotro-guide/) (official) | Recommends reviewed restaurants, listening bars and chocolate makers, starting with Ghana and Morocco. | Does not handle money | [Code](https://github.com/kopias/trotro-guide-mcp) |

<!-- end of list -->

## Add or correct a server

[Suggest a server](https://github.com/ikechukwuifeanyi/african-mcp-servers/issues/new?template=suggest.yml) with a short form, or add its file yourself: see [CONTRIBUTING.md](CONTRIBUTING.md). If you own a server and want it corrected or removed, [say so here](https://github.com/ikechukwuifeanyi/african-mcp-servers/issues/new?template=correct.yml).

## Licence

The code is under [Apache 2.0](LICENSE). The list and the daily data are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [Danfo](LICENSES/danfo-font.txt) and [Archivo](LICENSES/archivo-font.txt) fonts are under the SIL Open Font License. Names of companies and services belong to their owners.
