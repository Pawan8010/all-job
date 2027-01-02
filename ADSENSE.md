# Google AdSense on AmchiPDF

The code is ready, but ads are off until you switch them on. Google decides whether a site is approved and what it earns. Nothing here guarantees either.

## 1. Settings
Enter these in Render under **amchipdf > Environment**. They are read **when the server starts**, so saving and restarting is enough. None of them is needed at build time, and none is a secret: the publisher ID and ad unit numbers are visible in every page that shows ads.

| Name | Value |
|---|---|
| `VITE_ADSENSE_ENABLED` | `true` to load AdSense. Anything else keeps ads off |
| `VITE_ADSENSE_CLIENT_ID` | Your publisher ID, `ca-pub-` and 16 digits |
| `VITE_ADSENSE_..._SLOT` | Optional. Another number for one ad unit, or `off` to hide it. Names are in section 2 |
| `VITE_ADSENSE_AUTO_ADS` | `true` if Auto ads are on in AdSense |

The older `ADSENSE_...` names still work. Environment values win over the `/admin` form, which Render forgets at every restart.

With only the publisher ID set, the site already serves `/ads.txt` and the AdSense account tag, so Google can verify it while ads are still off.

## 2. Where ads can appear
The numbers are built in (`AD_UNITS` in `src/config/adsConfig.ts`) and belong to this site's publisher ID. With another publisher ID, replace them all.

| Ad unit | Number | Where it shows | Setting: `VITE_ADSENSE_...` |
|---|---|---|---|
| Home Top | `8108967294` | Home page, below the introduction | `HOME_TOP_SLOT` |
| Home Bottom | `6859610592` | Home page, below the list of tools. Hidden during a search | `HOME_BOTTOM_SLOT` |
| Home | `1696224309` | `/tools`, category pages and the AI directory, below the list | `HOME_SLOT` |
| Related Tools | `4233447259` | Category pages, after "Which tool do you need?" | `RELATED_TOOLS_SLOT` |
| Tool | `1379219052` | PDF, Word, Excel and other tools, after "How to use" | `TOOL_SLOT` |
| Image Tools | `8137033245` | Image tools, after "How to use" | `IMAGE_TOOLS_SLOT` |
| OCR Tools | `7375304277` | OCR and text tools, after "How to use" | `OCR_TOOLS_SLOT` |
| Tool Bottom | `2314549289` | Tools with at least 4 questions, after the questions | `TOOL_BOTTOM_SLOT` |
| Tool Sidebar | `3076278255` | Beside the help text of a tool, on screens of 1440 px or more. Replaces Tool Bottom there | `SIDEBAR_SLOT` |
| PDF Guides | `9191570946` | PDF guides, after the steps | `PDF_GUIDES_SLOT` |
| Word Guides | `2242397098` | Word guides, after the steps | `WORD_GUIDES_SLOT` |
| Calculator Guides | `4749140930` | Money and calculator guides, after the steps | `CALCULATOR_GUIDES_SLOT` |
| Conversion Guides | `3391138872` | Image conversion guides, after the steps | `CONVERSION_GUIDES_SLOT` |
| Excel Guides | `8616233758` | Excel guides, after the steps. There is no Excel guide yet | `EXCEL_GUIDES_SLOT` |
| Article | `9422048966` | OCR and security guides, after the steps | `ARTICLE_SLOT` |
| Guide Footer | `4106143107` | Longer guides (170 words or more), after the questions | `GUIDE_FOOTER_SLOT` |

A page shows at most two units. Ads are never beside upload, convert or download buttons, and not on a search that finds nothing.

Editors, password tools, GIF search, sign-in, account, admin, error, status, contact and policy pages never load the AdSense script. The script also loads only on the live domain, never on localhost or the onrender.com address. The list is in `src/config/adsConfig.ts`.

**Auto ads:** Google chooses their position, which could be next to an upload or download button. So when `VITE_ADSENSE_AUTO_ADS=true`, tool pages do not load AdSense at all. Keep this setting the same as the switch in AdSense: the site cannot see that switch.

**Moving between pages:** the site normally changes pages without a reload. A loaded ad script cannot be removed, so going between a page with ads and a page without them does a normal page load. With Auto ads on, every page with ads is loaded normally.

## 3. Steps in AdSense (only you can do these)
1. **Sites > New site:** enter `novesta.online`. AdSense accepts main domains, not subdomains of them ([Google](https://support.google.com/adsense/answer/12170421)).
2. Connect the main domain first (section 4), then verify with the **AdSense code snippet** and request the review.
3. **Ads > By ad unit > Display ads:** the 16 units are already built in. For a new number, change it in Render (section 2).
4. **Privacy & messaging > European regulations:** create and publish a message for `novesta.online`. It also covers its subdomains ([Google](https://support.google.com/adsense/answer/14223868)). Choose the version with **Do not consent**. This is Google's own certified consent tool, and personalized ads in the EEA, UK and Switzerland need a certified one ([Google](https://support.google.com/adsense/answer/13554116)). Create the US states message too if you have visitors there.
5. **Auto ads**, only if you want them: switch them on under **Ads**, then set `VITE_ADSENSE_AUTO_ADS=true`. Under **Excluded pages** add the tool pages as a second safeguard.
6. Complete the identity, address and payment checks when Google asks.

Visitors reopen the consent message with **Privacy and cookie settings** at the bottom of pages with ads. It appears only where the message applies. The privacy page also has a switch for non-personalized ads.

## 4. The main domain and ads.txt
Google verifies `novesta.online` and looks for ads.txt there first ([Google](https://support.google.com/adsense/answer/12171612)). If another website runs there, put the AdSense code and the ads.txt line on that website and skip this section. If not, this site can answer for that address too:

- `https://novesta.online/` shows the home page with the AdSense tags. Its canonical address stays `https://amchipdf.novesta.online/`.
- `https://novesta.online/ads.txt` shows the same line as this site, made from `VITE_ADSENSE_CLIENT_ID`:
  `google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0`
- Any other page goes to the same page on `amchipdf.novesta.online`.

To connect it:
1. `render.yaml` adds `novesta.online` to this service. Render adds `www` by itself. A domain can belong to only one service: if another one takes it, the whole Blueprint fails.
2. In Hostinger, remove the **redirect** on `novesta.online`. It sends every path, ads.txt too, to one address.
3. In Hostinger's DNS zone, set the `A` record for `@` to `216.24.57.1` and remove any other `A` or `AAAA` record for `@` ([Render](https://render.com/docs/configure-other-dns)). Leave `amchipdf`, MX and TXT records alone.
4. In Render, press **Verify** beside the domain and wait for the certificate.

If the main domain gets a separate website later, put the AdSense code and the ads.txt line on that website. If it uses a different publisher ID, its ads.txt also needs `subdomain=amchipdf.novesta.online`.

## 5. Checking it
- `/ads.txt` shows your own ID.
- The page source of `/` contains `adsbygoogle.js` once. The source of `/edit-pdf` does not contain it.
- Never click your own ads or ask others to.
