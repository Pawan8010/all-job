# Google AdSense on AmchiPDF

The code is ready, but ads are off until you switch them on. Google decides whether a site is approved and what it earns. Nothing here guarantees either.

## 1. Settings
Enter these in Render under **amchipdf > Environment**. They are read **when the server starts**, so saving and restarting is enough. None of them is needed at build time, and none is a secret: the publisher ID and ad unit numbers are visible in every page that shows ads.

| Name | Value |
|---|---|
| `VITE_ADSENSE_ENABLED` | `true` to load AdSense. Anything else keeps ads off |
| `VITE_ADSENSE_CLIENT_ID` | Your publisher ID, `ca-pub-` and 16 digits |
| `VITE_ADSENSE_HOME_SLOT` | Ad unit for the home page and the tool category pages |
| `VITE_ADSENSE_ARTICLE_SLOT` | Ad unit inside guides |
| `VITE_ADSENSE_TOOL_SLOT` | Optional. Ad unit in the help text under a tool |
| `VITE_ADSENSE_SIDEBAR_SLOT` | Optional. Ad unit beside guides on wide screens |
| `VITE_ADSENSE_AUTO_ADS` | `true` if Auto ads are on in AdSense |

The older `ADSENSE_...` names still work. Environment values win over the `/admin` form, which Render forgets at every restart.

With only the publisher ID set, the site already serves `/ads.txt` and the AdSense account tag, so Google can verify it while ads are still off.

## 2. Where ads can appear
- Home page, below the introduction.
- `/tools`, the category pages and the AI directory, below the list. Not when a search finds nothing.
- Guides, after the steps.
- Tool pages, between "How to use" and the questions. Never beside upload, convert or download buttons.

Editors, password tools, GIF search, sign-in, account, admin, error, status, contact and policy pages never load the AdSense script. The script also loads only on the live domain, never on localhost or the onrender.com address. The list is in `src/config/adsConfig.ts`.

**Auto ads:** Google chooses their position, which could be next to an upload or download button. So when `VITE_ADSENSE_AUTO_ADS=true`, tool pages do not load AdSense at all. Keep this setting the same as the switch in AdSense: the site cannot see that switch.

**Moving between pages:** the site normally changes pages without a reload. A loaded ad script cannot be removed, so going between a page with ads and a page without them does a normal page load. With Auto ads on, every page with ads is loaded normally.

## 3. Steps in AdSense (only you can do these)
1. **Sites > New site:** enter `novesta.online`. AdSense accepts main domains, not subdomains of them ([Google](https://support.google.com/adsense/answer/12170421)).
2. Connect the main domain first (section 4), then verify with the **AdSense code snippet** and request the review.
3. **Ads > By ad unit > Display ads:** create a responsive unit for each place you want, and copy its number into Render.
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
1. In Render, add `novesta.online` under this service's **Custom Domains**. A domain can belong to only one service, so remove it from any other service first. It is not in `render.yaml`, because a domain used elsewhere makes the whole Blueprint fail.
2. In Hostinger, remove the **redirect** on `novesta.online`. It sends every path, ads.txt too, to one address.
3. In Hostinger's DNS zone, set the `A` record for `@` to `216.24.57.1` and remove any other `A` or `AAAA` record for `@` ([Render](https://render.com/docs/configure-other-dns)). Leave `amchipdf`, MX and TXT records alone.
4. In Render, press **Verify** beside the domain and wait for the certificate.

If the main domain gets a separate website later, put the AdSense code and the ads.txt line on that website. If it uses a different publisher ID, its ads.txt also needs `subdomain=amchipdf.novesta.online`.

## 5. Checking it
- `/ads.txt` shows your own ID.
- The page source of `/` contains `adsbygoogle.js` once. The source of `/edit-pdf` does not contain it.
- Never click your own ads or ask others to.
