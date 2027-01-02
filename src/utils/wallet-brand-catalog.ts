export type WalletBrandId =
  // Networks (9)
  | "visa"
  | "mastercard"
  | "rupay"
  | "amex"
  | "diners"
  | "discover"
  | "maestro"
  | "jcb"
  | "unionpay"
  // Existing Indian Banks (5)
  | "sbi"
  | "hdfc"
  | "icici"
  | "axis"
  | "kotak"
  // Expanded Indian Public, Private & Small Finance Banks (22)
  | "pnb"
  | "bob"
  | "canara"
  | "unionbank"
  | "indusind"
  | "idfc"
  | "yesbank"
  | "federal"
  | "boi"
  | "indianbank"
  | "rbl"
  | "idbi"
  | "au"
  | "bandhan"
  | "centralbank"
  | "iob"
  | "uco"
  | "karnataka"
  | "sib"
  | "csb"
  | "equitas"
  | "ujjivan"
  // Global / International Banks (9)
  | "hsbc"
  | "citibank"
  | "sc"
  | "dbs"
  | "chase"
  | "bofa"
  | "barclays"
  | "revolut"
  | "wise"
  // Existing Cash / UPI / Wallet / Custom (4)
  | "cash"
  | "upi"
  | "wallet"
  | "custom"
  // UPI Apps, Wallets, Neobanks & Credit Products (18)
  | "gpay"
  | "phonepe"
  | "paytm"
  | "bhim"
  | "amazonpay"
  | "cred"
  | "mobikwik"
  | "airtel"
  | "jio"
  | "ippb"
  | "jupiter"
  | "fi"
  | "slice"
  | "onecard"
  | "niyo"
  | "paypal"
  | "applecard"
  | "applecash";

export type WalletBrandCategory = "network" | "bank" | "cash" | "digital";
export type WalletBrandFilter = "all" | "network" | "bank" | "digital";
export type WalletBrandLogoSource =
  | "payment-icon"
  | "auraveni"
  | "thesvg"
  | "simple-icons"
  | "local"
  | "monogram";

export interface WalletBrandMeta {
  id: WalletBrandId;
  label: string;
  shortLabel: string;
  category: WalletBrandCategory;
  keywords: string;
  aliases: readonly string[];
  logoKind: "vector" | "monogram";
  logoSource: WalletBrandLogoSource;
  /** Background hex for monogram badge tiles (and fallback contrast reference). */
  badgeBg?: string;
  /** Text/foreground hex for monogram badge tiles. */
  badgeFg?: string;
  /** Compact 2-4 char display label inside monogram tiles. */
  monogram?: string;
  /** Sub-label hint shown in picker rows (e.g., "Network", "Bank", "UPI & Wallet"). */
  sublabel?: string;
}

export const WALLET_BRANDS: WalletBrandMeta[] = [
  // ── Networks (9) ───────────────────────────────────────────────────────────
  {
    id: "visa",
    label: "Visa",
    shortLabel: "VISA",
    category: "network",
    keywords: "visa card debit credit international",
    aliases: ["visa"],
    logoKind: "vector",
    logoSource: "payment-icon",
    sublabel: "Network",
  },
  {
    id: "mastercard",
    label: "Mastercard",
    shortLabel: "MC",
    category: "network",
    keywords: "mastercard mc debit credit international",
    aliases: ["mc", "master card"],
    logoKind: "vector",
    logoSource: "payment-icon",
    sublabel: "Network",
  },
  {
    id: "rupay",
    label: "RuPay",
    shortLabel: "RuPay",
    category: "network",
    keywords: "rupay npci india debit credit upi",
    aliases: ["rupay", "npci"],
    logoKind: "vector",
    logoSource: "local",
    sublabel: "Network",
  },
  {
    id: "amex",
    label: "American Express",
    shortLabel: "AMEX",
    category: "network",
    keywords: "amex american express credit charge",
    aliases: ["amex", "american express"],
    logoKind: "vector",
    logoSource: "payment-icon",
    sublabel: "Network",
  },
  {
    id: "diners",
    label: "Diners Club",
    shortLabel: "DINERS",
    category: "network",
    keywords: "diners club international credit",
    aliases: ["diners", "dci"],
    logoKind: "vector",
    logoSource: "payment-icon",
    badgeBg: "#0079BE",
    badgeFg: "#FFFFFF",
    monogram: "DC",
    sublabel: "Network",
  },
  {
    id: "discover",
    label: "Discover",
    shortLabel: "DISC",
    category: "network",
    keywords: "discover card credit network us",
    aliases: ["discover", "disc"],
    logoKind: "vector",
    logoSource: "payment-icon",
    badgeBg: "#EA580C",
    badgeFg: "#FFFFFF",
    monogram: "DS",
    sublabel: "Network",
  },
  {
    id: "maestro",
    label: "Maestro",
    shortLabel: "MAES",
    category: "network",
    keywords: "maestro mastercard debit european",
    aliases: ["maestro"],
    logoKind: "vector",
    logoSource: "payment-icon",
    badgeBg: "#0099DF",
    badgeFg: "#FFFFFF",
    monogram: "MS",
    sublabel: "Network",
  },
  {
    id: "jcb",
    label: "JCB",
    shortLabel: "JCB",
    category: "network",
    keywords: "jcb japan credit bureau card",
    aliases: ["jcb"],
    logoKind: "vector",
    logoSource: "payment-icon",
    badgeBg: "#0E4C96",
    badgeFg: "#FFFFFF",
    monogram: "JCB",
    sublabel: "Network",
  },
  {
    id: "unionpay",
    label: "UnionPay",
    shortLabel: "UPI/UP",
    category: "network",
    keywords: "unionpay china cup card international",
    aliases: ["unionpay", "union pay", "cup"],
    logoKind: "vector",
    logoSource: "payment-icon",
    badgeBg: "#E21836",
    badgeFg: "#FFFFFF",
    monogram: "UP",
    sublabel: "Network",
  },

  // ── Indian Banks (27) ──────────────────────────────────────────────────────
  {
    id: "hdfc",
    label: "HDFC Bank",
    shortLabel: "HDFC",
    category: "bank",
    keywords: "hdfc millennia regalia infinia bank",
    aliases: ["hdfc"],
    logoKind: "vector",
    logoSource: "local",
    sublabel: "Bank",
  },
  {
    id: "sbi",
    label: "State Bank of India",
    shortLabel: "SBI",
    category: "bank",
    keywords: "sbi state bank india yono",
    aliases: ["sbi", "yono"],
    logoKind: "vector",
    logoSource: "local",
    sublabel: "Bank",
  },
  {
    id: "icici",
    label: "ICICI Bank",
    shortLabel: "ICICI",
    category: "bank",
    keywords: "icici coral amazon pay sapphiro bank",
    aliases: ["icici", "imobile"],
    logoKind: "vector",
    logoSource: "local",
    sublabel: "Bank",
  },
  {
    id: "axis",
    label: "Axis Bank",
    shortLabel: "AXIS",
    category: "bank",
    keywords: "axis flipkart ace magnus bank",
    aliases: ["axis"],
    logoKind: "vector",
    logoSource: "local",
    sublabel: "Bank",
  },
  {
    id: "kotak",
    label: "Kotak Mahindra",
    shortLabel: "KOTAK",
    category: "bank",
    keywords: "kotak 811 mahindra bank",
    aliases: ["kotak", "811"],
    logoKind: "vector",
    logoSource: "local",
    sublabel: "Bank",
  },
  {
    id: "pnb",
    label: "Punjab National Bank",
    shortLabel: "PNB",
    category: "bank",
    keywords: "punjab national bank india public",
    aliases: ["pnb"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#A20A3A",
    badgeFg: "#FFFFFF",
    monogram: "PNB",
    sublabel: "Bank",
  },
  {
    id: "bob",
    label: "Bank of Baroda",
    shortLabel: "BoB",
    category: "bank",
    keywords: "bank of baroda bob world india public",
    aliases: ["bob", "baroda"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#F26522",
    badgeFg: "#FFFFFF",
    monogram: "BoB",
    sublabel: "Bank",
  },
  {
    id: "canara",
    label: "Canara Bank",
    shortLabel: "CNRB",
    category: "bank",
    keywords: "canara bank india public",
    aliases: ["canara", "cnrb"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#0093D0",
    badgeFg: "#FFFFFF",
    monogram: "CAN",
    sublabel: "Bank",
  },
  {
    id: "unionbank",
    label: "Union Bank of India",
    shortLabel: "UBI",
    category: "bank",
    keywords: "union bank of india ubi public",
    aliases: ["ubi", "union bank", "union"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#D71920",
    badgeFg: "#FFFFFF",
    monogram: "UBI",
    sublabel: "Bank",
  },
  {
    id: "indusind",
    label: "IndusInd Bank",
    shortLabel: "IIB",
    category: "bank",
    keywords: "indusind bank private india",
    aliases: ["indusind", "indus"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#8B1D2C",
    badgeFg: "#FFFFFF",
    monogram: "IND",
    sublabel: "Bank",
  },
  {
    id: "idfc",
    label: "IDFC FIRST Bank",
    shortLabel: "IDFC",
    category: "bank",
    keywords: "idfc first bank millennia wealth private",
    aliases: ["idfc", "idfc first"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#9C1C28",
    badgeFg: "#FFFFFF",
    monogram: "IDFC",
    sublabel: "Bank",
  },
  {
    id: "yesbank",
    label: "Yes Bank",
    shortLabel: "YES",
    category: "bank",
    keywords: "yes bank private india",
    aliases: ["yes", "yes bank"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#005197",
    badgeFg: "#FFFFFF",
    monogram: "YES",
    sublabel: "Bank",
  },
  {
    id: "federal",
    label: "Federal Bank",
    shortLabel: "FED",
    category: "bank",
    keywords: "federal bank kerala private india",
    aliases: ["federal", "fed"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#004C97",
    badgeFg: "#FACC15",
    monogram: "FED",
    sublabel: "Bank",
  },
  {
    id: "boi",
    label: "Bank of India",
    shortLabel: "BoI",
    category: "bank",
    keywords: "bank of india boi public",
    aliases: ["boi"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#1D4E89",
    badgeFg: "#FFFFFF",
    monogram: "BoI",
    sublabel: "Bank",
  },
  {
    id: "indianbank",
    label: "Indian Bank",
    shortLabel: "INDB",
    category: "bank",
    keywords: "indian bank allahabad public",
    aliases: ["indian bank", "indbank"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#1E3A8A",
    badgeFg: "#FFFFFF",
    monogram: "INB",
    sublabel: "Bank",
  },
  {
    id: "rbl",
    label: "RBL Bank",
    shortLabel: "RBL",
    category: "bank",
    keywords: "rbl ratnakar bank credit private",
    aliases: ["rbl"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#1D3B8B",
    badgeFg: "#FFFFFF",
    monogram: "RBL",
    sublabel: "Bank",
  },
  {
    id: "idbi",
    label: "IDBI Bank",
    shortLabel: "IDBI",
    category: "bank",
    keywords: "idbi bank india",
    aliases: ["idbi"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#00694E",
    badgeFg: "#FFFFFF",
    monogram: "IDBI",
    sublabel: "Bank",
  },
  {
    id: "au",
    label: "AU Small Finance Bank",
    shortLabel: "AU",
    category: "bank",
    keywords: "au small finance bank lit credit",
    aliases: ["au", "au bank", "au sfb"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#6B21A8",
    badgeFg: "#FFFFFF",
    monogram: "AU",
    sublabel: "Bank",
  },
  {
    id: "bandhan",
    label: "Bandhan Bank",
    shortLabel: "BDN",
    category: "bank",
    keywords: "bandhan bank india private",
    aliases: ["bandhan"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#B91C1C",
    badgeFg: "#FFFFFF",
    monogram: "BDN",
    sublabel: "Bank",
  },
  {
    id: "centralbank",
    label: "Central Bank of India",
    shortLabel: "CBI",
    category: "bank",
    keywords: "central bank of india cbi public",
    aliases: ["cbi", "central bank"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#0055A4",
    badgeFg: "#FFFFFF",
    monogram: "CBI",
    sublabel: "Bank",
  },
  {
    id: "iob",
    label: "Indian Overseas Bank",
    shortLabel: "IOB",
    category: "bank",
    keywords: "indian overseas bank iob public",
    aliases: ["iob"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#0B4F9E",
    badgeFg: "#FFFFFF",
    monogram: "IOB",
    sublabel: "Bank",
  },
  {
    id: "uco",
    label: "UCO Bank",
    shortLabel: "UCO",
    category: "bank",
    keywords: "uco bank india public",
    aliases: ["uco"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#0072BC",
    badgeFg: "#FFFFFF",
    monogram: "UCO",
    sublabel: "Bank",
  },
  {
    id: "karnataka",
    label: "Karnataka Bank",
    shortLabel: "KBL",
    category: "bank",
    keywords: "karnataka bank kbl india",
    aliases: ["kbl", "karnataka"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#4C1D95",
    badgeFg: "#FFFFFF",
    monogram: "KBL",
    sublabel: "Bank",
  },
  {
    id: "sib",
    label: "South Indian Bank",
    shortLabel: "SIB",
    category: "bank",
    keywords: "south indian bank sib kerala",
    aliases: ["sib"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#9F1239",
    badgeFg: "#FFFFFF",
    monogram: "SIB",
    sublabel: "Bank",
  },
  {
    id: "csb",
    label: "CSB Bank",
    shortLabel: "CSB",
    category: "bank",
    keywords: "csb catholic syrian bank india",
    aliases: ["csb"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#15803D",
    badgeFg: "#FFFFFF",
    monogram: "CSB",
    sublabel: "Bank",
  },
  {
    id: "equitas",
    label: "Equitas Small Finance Bank",
    shortLabel: "EQT",
    category: "bank",
    keywords: "equitas small finance bank sfb",
    aliases: ["equitas", "eqt"],
    logoKind: "monogram",
    logoSource: "monogram",
    badgeBg: "#0F4C81",
    badgeFg: "#FFFFFF",
    monogram: "EQ",
    sublabel: "Bank",
  },
  {
    id: "ujjivan",
    label: "Ujjivan Small Finance Bank",
    shortLabel: "UJJ",
    category: "bank",
    keywords: "ujjivan small finance bank sfb",
    aliases: ["ujjivan", "ujj"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#047857",
    badgeFg: "#FFFFFF",
    monogram: "UJ",
    sublabel: "Bank",
  },

  // ── Global / International Banks (9) ───────────────────────────────────────
  {
    id: "hsbc",
    label: "HSBC",
    shortLabel: "HSBC",
    category: "bank",
    keywords: "hsbc global international uk hk bank",
    aliases: ["hsbc"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#DB0011",
    badgeFg: "#FFFFFF",
    monogram: "HSBC",
    sublabel: "Global Bank",
  },
  {
    id: "citibank",
    label: "Citibank",
    shortLabel: "CITI",
    category: "bank",
    keywords: "citibank citi global us credit bank",
    aliases: ["citi", "citibank"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#003B70",
    badgeFg: "#FFFFFF",
    monogram: "citi",
    sublabel: "Global Bank",
  },
  {
    id: "sc",
    label: "Standard Chartered",
    shortLabel: "SC",
    category: "bank",
    keywords: "standard chartered sc global bank",
    aliases: ["sc", "scb", "standard chartered", "stanchart"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#0072AA",
    badgeFg: "#FFFFFF",
    monogram: "SC",
    sublabel: "Global Bank",
  },
  {
    id: "dbs",
    label: "DBS Bank",
    shortLabel: "DBS",
    category: "bank",
    keywords: "dbs digibank singapore global bank",
    aliases: ["dbs", "digibank"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#E61E2A",
    badgeFg: "#FFFFFF",
    monogram: "DBS",
    sublabel: "Global Bank",
  },
  {
    id: "chase",
    label: "Chase",
    shortLabel: "CHASE",
    category: "bank",
    keywords: "chase jpmorgan sapphire freedom us bank",
    aliases: ["chase", "jpmorgan", "jp morgan"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#117ACA",
    badgeFg: "#FFFFFF",
    monogram: "CH",
    sublabel: "Global Bank",
  },
  {
    id: "bofa",
    label: "Bank of America",
    shortLabel: "BofA",
    category: "bank",
    keywords: "bank of america bofa boa us bank",
    aliases: ["bofa", "boa"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#012169",
    badgeFg: "#FFFFFF",
    monogram: "BofA",
    sublabel: "Global Bank",
  },
  {
    id: "barclays",
    label: "Barclays",
    shortLabel: "BARC",
    category: "bank",
    keywords: "barclays uk global bank barclaycard",
    aliases: ["barclays", "barc"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#00AEEF",
    badgeFg: "#002B49",
    monogram: "BR",
    sublabel: "Global Bank",
  },
  {
    id: "revolut",
    label: "Revolut",
    shortLabel: "REV",
    category: "bank",
    keywords: "revolut neobank uk eu forex travel card",
    aliases: ["revolut", "rev"],
    logoKind: "vector",
    logoSource: "thesvg",
    badgeBg: "#111827",
    badgeFg: "#FFFFFF",
    monogram: "R",
    sublabel: "Global Neobank",
  },
  {
    id: "wise",
    label: "Wise",
    shortLabel: "WISE",
    category: "bank",
    keywords: "wise transferwise multi currency forex card",
    aliases: ["wise", "transferwise"],
    logoKind: "vector",
    logoSource: "thesvg",
    badgeBg: "#9FE870",
    badgeFg: "#163300",
    monogram: "WISE",
    sublabel: "Global Account",
  },

  // ── UPI Apps, Wallets, Neobanks, Credit Products & Cash (20) ───────────────
  {
    id: "gpay",
    label: "Google Pay",
    shortLabel: "GPay",
    category: "digital",
    keywords: "google pay gpay upi wallet india",
    aliases: ["gpay", "google pay", "tez", "upi"],
    logoKind: "vector",
    logoSource: "thesvg",
    badgeBg: "#1A73E8",
    badgeFg: "#FFFFFF",
    monogram: "GPay",
    sublabel: "UPI & Wallet",
  },
  {
    id: "phonepe",
    label: "PhonePe",
    shortLabel: "Pe",
    category: "digital",
    keywords: "phonepe phone pe upi wallet india",
    aliases: ["phonepe", "phone pe", "upi"],
    logoKind: "vector",
    logoSource: "thesvg",
    badgeBg: "#5F259F",
    badgeFg: "#FFFFFF",
    monogram: "Pe",
    sublabel: "UPI & Wallet",
  },
  {
    id: "paytm",
    label: "Paytm",
    shortLabel: "Paytm",
    category: "digital",
    keywords: "paytm upi wallet payments bank india",
    aliases: ["paytm", "upi"],
    logoKind: "vector",
    logoSource: "thesvg",
    badgeBg: "#00BAF2",
    badgeFg: "#002970",
    monogram: "PTM",
    sublabel: "UPI & Wallet",
  },
  {
    id: "bhim",
    label: "BHIM UPI",
    shortLabel: "BHIM",
    category: "digital",
    keywords: "bhim npci upi india app",
    aliases: ["bhim", "upi", "npci"],
    logoKind: "monogram",
    logoSource: "monogram",
    badgeBg: "#F97316",
    badgeFg: "#FFFFFF",
    monogram: "BHIM",
    sublabel: "UPI",
  },
  {
    id: "amazonpay",
    label: "Amazon Pay",
    shortLabel: "APay",
    category: "digital",
    keywords: "amazon pay apay wallet upi credit",
    aliases: ["amazon pay", "apay", "amazon", "upi"],
    logoKind: "vector",
    logoSource: "simple-icons",
    badgeBg: "#232F3E",
    badgeFg: "#FF9900",
    monogram: "AP",
    sublabel: "Wallet & UPI",
  },
  {
    id: "cred",
    label: "CRED",
    shortLabel: "CRED",
    category: "digital",
    keywords: "cred credit card bill upi pay",
    aliases: ["cred", "upi"],
    logoKind: "monogram",
    logoSource: "monogram",
    badgeBg: "#0F0F10",
    badgeFg: "#FFFFFF",
    monogram: "CRED",
    sublabel: "Credit & UPI",
  },
  {
    id: "mobikwik",
    label: "MobiKwik",
    shortLabel: "MK",
    category: "digital",
    keywords: "mobikwik wallet zip upi india",
    aliases: ["mobikwik", "mbk", "upi"],
    logoKind: "monogram",
    logoSource: "monogram",
    badgeBg: "#0089E0",
    badgeFg: "#FFFFFF",
    monogram: "MK",
    sublabel: "Wallet & UPI",
  },
  {
    id: "airtel",
    label: "Airtel Payments Bank",
    shortLabel: "APBL",
    category: "digital",
    keywords: "airtel payments bank thanks wallet upi",
    aliases: ["airtel", "apbl", "upi"],
    logoKind: "vector",
    logoSource: "thesvg",
    badgeBg: "#E40000",
    badgeFg: "#FFFFFF",
    monogram: "AIR",
    sublabel: "Payments Bank",
  },
  {
    id: "jio",
    label: "Jio Payments Bank",
    shortLabel: "JIO",
    category: "digital",
    keywords: "jio payments bank finance wallet upi",
    aliases: ["jio", "jpb", "upi"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#0F3CC9",
    badgeFg: "#FFFFFF",
    monogram: "JIO",
    sublabel: "Payments Bank",
  },
  {
    id: "ippb",
    label: "India Post Payments Bank",
    shortLabel: "IPPB",
    category: "digital",
    keywords: "india post payments bank ippb dakpay",
    aliases: ["ippb", "india post", "dakpay"],
    logoKind: "vector",
    logoSource: "auraveni",
    badgeBg: "#B91C1C",
    badgeFg: "#FDE047",
    monogram: "IPPB",
    sublabel: "Payments Bank",
  },
  {
    id: "jupiter",
    label: "Jupiter",
    shortLabel: "JUP",
    category: "digital",
    keywords: "jupiter neobank edge federal money",
    aliases: ["jupiter"],
    logoKind: "monogram",
    logoSource: "monogram",
    badgeBg: "#F37254",
    badgeFg: "#FFFFFF",
    monogram: "JUP",
    sublabel: "Neobank",
  },
  {
    id: "fi",
    label: "Fi Money",
    shortLabel: "Fi",
    category: "digital",
    keywords: "fi money neobank federal epiq",
    aliases: ["fi", "fi money"],
    logoKind: "vector",
    logoSource: "thesvg",
    badgeBg: "#00B899",
    badgeFg: "#FFFFFF",
    monogram: "Fi",
    sublabel: "Neobank",
  },
  {
    id: "slice",
    label: "Slice",
    shortLabel: "slice",
    category: "digital",
    keywords: "slice credit card upi neobank",
    aliases: ["slice", "upi"],
    logoKind: "monogram",
    logoSource: "monogram",
    badgeBg: "#6C2BD9",
    badgeFg: "#FFFFFF",
    monogram: "SL",
    sublabel: "Credit & UPI",
  },
  {
    id: "onecard",
    label: "OneCard",
    shortLabel: "ONE",
    category: "digital",
    keywords: "onecard metal credit card fpl",
    aliases: ["onecard", "one card", "1card"],
    logoKind: "monogram",
    logoSource: "monogram",
    badgeBg: "#18181B",
    badgeFg: "#FFFFFF",
    monogram: "ONE",
    sublabel: "Credit Product",
  },
  {
    id: "niyo",
    label: "Niyo",
    shortLabel: "NIYO",
    category: "digital",
    keywords: "niyo global forex travel zero markup card",
    aliases: ["niyo", "niyo global"],
    logoKind: "monogram",
    logoSource: "monogram",
    badgeBg: "#0052CC",
    badgeFg: "#FFFFFF",
    monogram: "NIYO",
    sublabel: "Travel & Forex",
  },
  {
    id: "paypal",
    label: "PayPal",
    shortLabel: "PP",
    category: "digital",
    keywords: "paypal wallet global international usd",
    aliases: ["paypal", "pp"],
    logoKind: "vector",
    logoSource: "payment-icon",
    badgeBg: "#003087",
    badgeFg: "#FFFFFF",
    monogram: "PP",
    sublabel: "Digital Wallet",
  },
  {
    id: "applecard",
    label: "Apple Card",
    shortLabel: "CARD",
    category: "digital",
    keywords: "apple card titanium credit wallet",
    aliases: ["apple card", "apple"],
    logoKind: "vector",
    logoSource: "thesvg",
    badgeBg: "#2C2C2E",
    badgeFg: "#FFFFFF",
    monogram: "AC",
    sublabel: "Credit Product",
  },
  {
    id: "applecash",
    label: "Apple Cash",
    shortLabel: "CASH",
    category: "digital",
    keywords: "apple cash wallet digital pay",
    aliases: ["apple cash", "apple pay"],
    logoKind: "vector",
    logoSource: "thesvg",
    badgeBg: "#1C1C1E",
    badgeFg: "#FFFFFF",
    monogram: "A$",
    sublabel: "Digital Wallet",
  },
  {
    id: "upi",
    label: "UPI Lite / Account",
    shortLabel: "UPI",
    category: "digital",
    keywords: "upi lite npci digital account",
    aliases: ["upi", "upi lite"],
    logoKind: "vector",
    logoSource: "thesvg",
    sublabel: "UPI",
  },
  {
    id: "cash",
    label: "Physical Cash",
    shortLabel: "CASH",
    category: "cash",
    keywords: "cash wallet notes currency hand",
    aliases: ["cash", "notes"],
    logoKind: "vector",
    logoSource: "local",
    sublabel: "Cash",
  },
  {
    id: "wallet",
    label: "Digital Wallet",
    shortLabel: "WALLET",
    category: "digital",
    keywords: "digital wallet generic card",
    aliases: ["wallet"],
    logoKind: "vector",
    logoSource: "local",
    sublabel: "Wallet",
  },
];

export const WALLET_BRAND_FILTER_OPTIONS: readonly {
  id: WalletBrandFilter;
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "network", label: "Networks" },
  { id: "bank", label: "Banks" },
  { id: "digital", label: "Wallets & UPI" },
] as const;

export function getWalletBrandById(
  id: string | null | undefined,
): WalletBrandMeta | undefined {
  if (!id) return undefined;
  return WALLET_BRANDS.find((b) => b.id === id);
}

export function filterWalletBrands(
  brands: readonly WalletBrandMeta[],
  query: string,
  filter: WalletBrandFilter = "all",
): WalletBrandMeta[] {
  const q = query.trim().toLowerCase();

  return brands.filter((b) => {
    if (filter !== "all") {
      if (filter === "digital") {
        if (b.category !== "digital" && b.category !== "cash") return false;
      } else if (b.category !== filter) {
        return false;
      }
    }

    if (!q) return true;

    return (
      b.label.toLowerCase().includes(q) ||
      b.shortLabel.toLowerCase().includes(q) ||
      b.id.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q) ||
      b.keywords.toLowerCase().includes(q) ||
      b.aliases.some((alias) => alias.toLowerCase().includes(q))
    );
  });
}
