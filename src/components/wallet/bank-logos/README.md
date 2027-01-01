# Bundled Wallet Brand Logos — Sources & Attribution

All logos in this directory are offline-bundled `react-native-svg` TSX components converted locally via `svgo` (preserving `viewBox` and prefixing IDs per component) and `@svgr/cli --native --typescript --memo`. Zero remote URLs or runtime `SvgUri` fetches are used.

## Sources & Licenses

1. **Card Networks & PayPal (`react-svg-credit-card-payment-icons@6.2.1`)**
   - Imported tree-shakably from `react-svg-credit-card-payment-icons/icons/flat-rounded`.
   - License: **Apache-2.0** (with bundled `NOTICE` and `licenses/MIT.txt`).
   - Used for: `visa`, `mastercard`, `amex`, `diners`, `discover`, `maestro`, `jcb`, `unionpay`, `paypal`.
   - Repo: https://github.com/marcovoliveira/svg-credit-card-payment-icons

2. **Indian & Global Banks (`auraveni/global-bank-logos`)**
   - License: **MIT**.
   - Repo: https://github.com/auraveni/global-bank-logos
   - Used for: `pnb`, `bob`, `canara`, `unionbank`, `indusind`, `idfc`, `yesbank`, `federal`, `boi`, `indianbank`, `rbl`, `idbi`, `au`, `bandhan`, `centralbank`, `iob`, `uco`, `karnataka`, `sib`, `csb`, `ujjivan`, `jio`, `ippb`, `hsbc`, `citibank`, `sc`, `dbs`, `chase`, `bofa`, `barclays`.
   - Conversion notes:
     - `federal.tsx`: inlined the original CSS rule `.s0 { fill: #004cbe }` and removed unused duplicated Inkscape/Photoshop `id` attributes.
     - `boi.tsx`: stripped one 84.5 KB microscopic inner-circle calligraphy path (110 subpaths inside a 4×4px region, invisible at mobile icon sizes) to keep `boi.tsx` at ~1.0 KB while preserving the star, orange tips, blue pentagon, and inner circle.
     - `bandhan.tsx`: stripped unsupported CSS `style="mask-type:luminance"` from `<Mask>`.

3. **UPI Apps, Wallets, Neobanks & Apple Mark (`thesvg.org`)**
   - Source: https://thesvg.org/
   - Used for: `airtel`, `gpay`, `phonepe`, `paytm`, `upi`, `revolut`, `wise`, `fi`, `apple` (for `applecard` and `applecash`).
   - Conversion notes:
     - `upi.tsx`: converted inline `style="fill: ..."` attributes to plain `fill` props.
     - `apple.tsx`: accepts `color` prop (defaults to `#FFFFFF`).

4. **Monochrome Fallback (`simple-icons`)**
   - Source: https://simpleicons.org/ (CC0 1.0).
   - Used for: `amazonpay` (`amazonpay.tsx`, accepts `color` prop defaulting to `#232F3E`).

5. **Kept Local Verified SVGs (`src/components/wallet/brand-icons.tsx`)**
   - Used for: `rupay` (not included in `react-svg-credit-card-payment-icons`), `hdfc`, `sbi`, `icici`, `axis`, `kotak`, `cash`, `wallet`, `custom`.

6. **Brand-Colored Monogram Placeholders**
   - Brands absent from the verified sources above intentionally stay as crisp monogram tiles (no invented SVG paths): `equitas`, `bhim`, `cred`, `mobikwik`, `jupiter`, `slice`, `onecard`, `niyo`.

## Trademark Notice

All bank, card network, UPI, wallet, and fintech logos and names are trademarks or registered trademarks of their respective owners. They are used solely to help users identify their own accounts and cards inside WealthFlow and do not imply endorsement or affiliation.
