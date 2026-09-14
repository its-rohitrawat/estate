export const SITE = {
  name: "Aarize Group",
  legal: "Aarize Group",
  tagline: "Crafting beyond the expected",
  phone: "+91 9464 700 700",
  phoneHref: "tel:+919464700700",
  emails: ["sales@aarize.in", "crm@aarize.in"],
  address:
    "3rd Floor, Spaze Boulevard - 1, Sohna Road, Sector 47, Gurugram-122002, Haryana, India",
  socials: [
    { label: "Instagram", href: "https://www.instagram.com/" },
    { label: "LinkedIn", href: "https://www.linkedin.com/" },
    { label: "Facebook", href: "https://www.facebook.com/" },
    { label: "YouTube", href: "https://www.youtube.com/" },
  ],
} as const;

export type NavItem = {
  label: string;
  href: string;
  children?: { label: string; href: string }[];
};

/** Mirrors the route map published at aarize.in/sitemap.xml */
export const NAV: NavItem[] = [
  { label: "Residential", href: "/residential" },
  {
    label: "Commercial",
    href: "/commercial",
    children: [{ label: "South Drive", href: "/commercial/south-drive" }],
  },
  {
    label: "Retail",
    href: "/retail",
    children: [{ label: "The Tessoro", href: "/retail/thetessoro" }],
  },
  {
    label: "Township",
    href: "/township",
    children: [{ label: "Karnelya", href: "/township/karnelya" }],
  },
  {
    label: "About Us",
    href: "/people",
    children: [
      { label: "Our People", href: "/people" },
      { label: "Life at Aarize", href: "/life-at-aarize" },
      { label: "Awards", href: "/awards" },
      { label: "Events", href: "/events" },
      { label: "Celebration", href: "/celebration" },
    ],
  },
  {
    label: "Media",
    href: "/media",
    children: [
      { label: "News", href: "/media" },
      { label: "Advertisements", href: "/advertisement" },
      { label: "Newsletter", href: "/newsletter" },
    ],
  },
  { label: "Career", href: "/careers" },
  { label: "Blogs", href: "/blog" },
  { label: "Contact Us", href: "/contact" },
];

export const FOOTER_LINKS = [
  { label: "Life at Aarize", href: "/life-at-aarize" },
  { label: "Events", href: "/events" },
  { label: "Awards", href: "/awards" },
  { label: "Blogs", href: "/blog" },
  { label: "Newsletter", href: "/newsletter" },
  { label: "Project Documents", href: "/project-documents" },
  { label: "Disclaimer", href: "/disclaimer" },
];

export type Project = {
  slug: string;
  href: string;
  name: string;
  category: "Residential" | "Commercial" | "Retail" | "Township";
  tagline: string;
  location: string;
  year: string;
  status: "Now Launched" | "Under Development" | "Delivered";
  scale: string;
  rera?: string;
  reraNote?: string;
  intro: string;
  body: string[];
  highlights: { k: string; v: string }[];
  amenities: string[];
  hero: string;
  gallery: string[];
};

const r = (n: string) => `/renders/${n}.webp`;

export const PROJECTS: Project[] = [
  {
    slug: "south-drive",
    href: "/commercial/south-drive",
    name: "South Drive",
    category: "Commercial",
    tagline: "The Address of Progress",
    location: "Sector 69, Gurugram",
    year: "2024",
    status: "Now Launched",
    scale: "Basement + Ground + 4 Floors",
    rera: "RC/REP/HARERA/GGM/778/510/2024/05",
    reraNote: "Registered 22.01.2024",
    intro:
      "Drive your asset's growth with South Drive. This premier collection of SCO plots in Gurugram gives you the freedom to attract brands of choice.",
    body: [
      "South Drive sits on a 60-metre wide road off the Southern Peripheral Road, in the fold of Gurugram's fastest-consolidating commercial corridor. Two and three-side open plots, complete land ownership, and a DTCP-approved envelope of basement plus ground plus four floors.",
      "The catchment is already built: more than 200,000 families within reach, Sohna Road and Cyber City II minutes away, a proposed metro station at the doorstep. What South Drive adds is the freedom to shape the asset — a built-to-suit leasing module that lets retail brands take the space they need, the way they need it.",
    ],
    highlights: [
      { k: "Format", v: "Shop-Cum-Office plots" },
      { k: "Frontage", v: "60 m wide road, off SPR" },
      { k: "Envelope", v: "B + G + 4, DTCP approved" },
      { k: "Catchment", v: "200,000+ families" },
    ],
    amenities: [
      "Two and three-side open plots",
      "Complete land ownership",
      "24/7 power backup for common areas",
      "Sophisticated security systems",
      "Built-to-suit leasing module",
      "Proposed metro station nearby",
      "Minutes from Cyber City II",
      "Direct access to NH-48 & Golf Course Extension",
    ],
    hero: r("road-day-02"),
    gallery: [
      r("road-day-03"),
      r("road-night"),
      r("gate-day"),
      r("aerial-day"),
    ],
  },
  {
    slug: "thetessoro",
    href: "/retail/thetessoro",
    name: "Aarize The Tessoro",
    category: "Retail",
    tagline: "In the right hands, vision turns into treasure",
    location: "Sector 114, Dwarka Expressway, Gurugram",
    year: "2024",
    status: "Under Development",
    scale: "Ultra-luxury retail destination",
    rera: "HARERA — Sector 114, Gurugram",
    reraNote: "Refer Project Documents for the current registration",
    intro:
      "An ultra-luxury retail destination on the Dwarka Expressway, built for the connoisseur rather than the crowd.",
    body: [
      "The Tessoro is an argument against the identical mall. Its courts are open to the sky, its corridors are wide enough to slow you down, and its frontages are sized for houses that measure their presence in decades rather than seasons.",
      "Positioned on Sector 114 of the Dwarka Expressway — the aerocity-adjacent stretch that now carries Delhi's spillover of wealth — it reads as a promenade first and a shopping centre second.",
    ],
    highlights: [
      { k: "Address", v: "Sector 114, Dwarka Expressway" },
      { k: "Character", v: "Open-air luxury promenade" },
      { k: "Anchors", v: "Flagship & F&B led" },
      { k: "Access", v: "Minutes from IGI Airport" },
    ],
    amenities: [
      "Double-height flagship frontages",
      "Central court with water feature",
      "Sky-open retail promenade",
      "Curated F&B precinct",
      "Valet & multi-level parking",
      "Concierge-grade facility management",
      "Landscaped arrival plaza",
      "Night-lit architectural facade",
    ],
    hero: r("central-court-day"),
    gallery: [
      r("central-court-night"),
      r("corridor-day"),
      r("fountain-day"),
      r("aerial-night"),
    ],
  },
  {
    slug: "karnelya",
    href: "/township/karnelya",
    name: "Karnelya",
    category: "Township",
    tagline: "The Jewel of Karnal",
    location: "Sector 34, Karnal, Haryana",
    year: "2026",
    status: "Now Launched",
    scale: "9.4166 acres (3.81076 hectares) approx.",
    rera: "HRERA-PKL-KRL-831-2026",
    reraNote:
      "Registered 16.01.2026 · Valid until 14.10.2030 · HRERA, Panchkula",
    intro:
      "European-inspired plots in Karnal, where timeless cobblestone streets converge with refined modern boulevards.",
    body: [
      "Karnelya is a plotted township that borrows its manners from the small cities of Europe — streets scaled to the walker, facades held to a common line, a clubhouse that behaves like a town square.",
      "Nine and a half acres, centrally located in Sector 34, shaped by heritage and vision. Every day here is meant to feel like a European holiday, which is a large claim for a plotted development and the reason the masterplan is experience-driven rather than yield-driven.",
    ],
    highlights: [
      { k: "Development", v: "9.4166 acres approx." },
      { k: "Typology", v: "European-inspired plots" },
      { k: "Address", v: "Sector 34, Karnal" },
      { k: "RERA", v: "HRERA-PKL-KRL-831-2026" },
    ],
    amenities: [
      "Grand Clubhouse",
      "Swimming Pool",
      "Landscaped Greens",
      "Kids' Play Area",
      "Indoor Arena",
      "Library",
      "Banquet Hall",
      "Restaurant",
      "Gymnasium",
      "Gated Security",
    ],
    hero: r("aerial-day"),
    gallery: [
      r("fountain-day"),
      r("central-court-day"),
      r("road-day-03"),
      r("gate-day"),
    ],
  },
];

export const projectBySlug = (slug: string) =>
  PROJECTS.find((p) => p.slug === slug);

export const projectsByCategory = (c: Project["category"]) =>
  PROJECTS.filter((p) => p.category === c);

export const TIMELINE = [
  {
    year: "1979",
    text: "The group's first land holdings are assembled in and around Gurugram.",
  },
  {
    year: "2013",
    text: "Spaze I Tech Park and Spaze Platinum Tower establish the IT-park portfolio.",
  },
  {
    year: "2015",
    text: "Spaze Privy The Address and Spaze Privy 72 bring the residential practice to scale.",
  },
  {
    year: "2022",
    text: "Spaze Grand Central 114 — the grandest SCO of Gurugram, across 12.336* acres approx.",
  },
  {
    year: "2024",
    text: "South Drive and Aarize The Tessoro launch on SPR and the Dwarka Expressway.",
  },
  { year: "2026", text: "Karnelya opens the township chapter in Karnal." },
];

export const PILLARS = [
  {
    k: "Modern Architecture",
    v: "Form that answers to the site, the light and the century it is built in — not to a template.",
  },
  {
    k: "Bespoke Planning",
    v: "Masterplans drawn around how a place will actually be used, then held to that discipline.",
  },
  {
    k: "Discerning Quality",
    v: "True luxury is found in the details that others overlook. We specify for the twentieth year, not the first.",
  },
];

export const DIFFERENCE = [
  "Expansive Green Integration",
  "Smart-Space Layouts",
  "Refined Finishes",
  "Future-Ready Design",
  "Strategic Connectivity",
  "Sustainable Innovation",
];

export type Category = {
  slug: string;
  label: Project["category"];
  title: string;
  eyebrow: string;
  lede: string;
  body: string[];
  pillars: { k: string; v: string }[];
  hero: string;
  faqs: { q: string; a: string }[];
};

export const CATEGORIES: Category[] = [
  {
    slug: "residential",
    label: "Residential",
    eyebrow: "Crafting beyond the expected",
    title: "Elite residential projects in Gurugram",
    lede: "The opulence within the residential sphere is confined to identical offerings, designs and planning. We think that is a failure of ambition, not a constraint.",
    body: [
      "Redefining opulence in the Millennium City means refusing the standard kit of parts. Our residential practice starts with the plot and the light, then works outward: where the sun lands at four in the afternoon, how far a resident walks from car to lift, which wall a family will actually put a sofa against.",
      "True luxury is found in the details that others overlook — the depth of a balcony, the acoustic separation between floors, the twentieth-year condition of a lobby finish. Those are the decisions we spend our time on.",
    ],
    pillars: PILLARS,
    hero: "/renders/central-court-night.webp",
    faqs: [
      {
        q: "Where are Aarize residential projects located?",
        a: "Our residential portfolio is concentrated in Gurugram and along the Dwarka Expressway, with the township practice extending to Karnal.",
      },
      {
        q: "Are the projects RERA registered?",
        a: "Yes. Registration numbers for each project are published on the project page and in Project Documents.",
      },
      {
        q: "How do I arrange a site visit?",
        a: "Call +91 9464 700 700 or write to sales@aarize.in and our team will arrange a visit at a time that suits you.",
      },
    ],
  },
  {
    slug: "commercial",
    label: "Commercial",
    eyebrow: "Tap into the changing landscape of Gurugram",
    title: "Commercial addresses built for the next decade",
    lede: "SCO plots and workspaces on the corridors that Gurugram is consolidating around — with complete land ownership and the freedom to attract brands of choice.",
    body: [
      "Gurugram's commercial centre of gravity has moved. The Southern Peripheral Road and the sectors around it now carry the catchment, the connectivity and the corporate density that the older micro-markets once monopolised.",
      "We are driven by imagination rather than precedent: a built-to-suit leasing module, plots open on two and three sides, and envelopes approved for basement plus ground plus four floors. The asset stays yours to shape.",
    ],
    pillars: [
      {
        k: "Complete ownership",
        v: "Freehold plots, not a share of a strata-titled floor.",
      },
      {
        k: "Built-to-suit",
        v: "Leasing modules sized to the brand rather than the drawing.",
      },
      {
        k: "Corridor logic",
        v: "Frontage on the roads the city is actually growing along.",
      },
    ],
    hero: "/renders/road-day-02.webp",
    faqs: [
      {
        q: "What is an SCO plot?",
        a: "Shop-Cum-Office: a freehold commercial plot on which the owner builds, typically basement plus ground plus four floors under DTCP-approved norms.",
      },
      {
        q: "Can I lease the built space to a brand?",
        a: "Yes. South Drive includes a built-to-suit leasing module designed for exactly that.",
      },
      {
        q: "Is financing available?",
        a: "Our team can introduce you to lenders active in the SCO segment. Speak to sales@aarize.in.",
      },
    ],
  },
  {
    slug: "retail",
    label: "Retail",
    eyebrow: "Curate new experiences for the connoisseurs",
    title: "Retail destinations, not shopping centres",
    lede: "Open to the sky, wide enough to slow you down, and sized for houses that measure their presence in decades rather than seasons.",
    body: [
      "The identical mall is an argument we have never found convincing. A retail destination earns its footfall by being somewhere people want to be at seven in the evening — which is a question of air, light, width and adjacency long before it is a question of tenant mix.",
      "Aarize The Tessoro is built on that premise: a promenade first, a shopping centre second, on the stretch of the Dwarka Expressway that now carries Delhi's spillover of wealth.",
    ],
    pillars: [
      {
        k: "Open-air promenade",
        v: "Courts open to the sky rather than sealed atria.",
      },
      {
        k: "Flagship frontage",
        v: "Double-height fronts for houses that need presence.",
      },
      {
        k: "Curated F&B",
        v: "A food precinct planned as a destination in its own right.",
      },
    ],
    hero: "/renders/corridor-day.webp",
    faqs: [
      {
        q: "What retail formats are available?",
        a: "Flagship frontages, in-line units and an F&B precinct. Unit plates and frontages are shared on request.",
      },
      {
        q: "Where is The Tessoro?",
        a: "Sector 114 on the Dwarka Expressway, minutes from IGI Airport.",
      },
      {
        q: "Who manages the asset?",
        a: "Concierge-grade facility management, with a single operator across the precinct.",
      },
    ],
  },
  {
    slug: "township",
    label: "Township",
    eyebrow: "Where every day feels like a European holiday",
    title: "Townships planned around how a place is lived in",
    lede: "Timeless cobblestone streets converge with refined modern boulevards. Nine and a half acres in Karnal, shaped by heritage and vision.",
    body: [
      "A plotted township is usually planned for yield: maximise saleable area, minimise everything else. Karnelya is planned for experience — streets scaled to the walker, facades held to a common line, a clubhouse that behaves like a town square.",
      "That is a harder brief and a slower one. It is also the only version of a township that is still pleasant to live in twenty years after the last plot is sold.",
    ],
    pillars: [
      {
        k: "Experience-driven masterplan",
        v: "Streets and squares first, plot lines second.",
      },
      {
        k: "European vernacular",
        v: "Cobblestone streets against modern boulevards.",
      },
      {
        k: "Clubhouse as town square",
        v: "One civic heart rather than scattered amenity.",
      },
    ],
    hero: "/renders/aerial-day.webp",
    faqs: [
      {
        q: "How large is Karnelya?",
        a: "9.4166 acres (3.81076 hectares) approximately, in Sector 34, Karnal.",
      },
      {
        q: "Is Karnelya RERA registered?",
        a: "Yes — HRERA-PKL-KRL-831-2026, registered 16.01.2026 with HRERA Panchkula, valid until 14.10.2030.",
      },
      {
        q: "What plot sizes are offered?",
        a: "A range of plot sizes across the masterplan. Current availability is shared by our sales team.",
      },
    ],
  },
];

export const categoryBySlug = (slug: string) =>
  CATEGORIES.find((c) => c.slug === slug);

export const GALLERY = [
  { src: "/renders/aerial-day.webp", caption: "Masterplan, aerial — day" },
  { src: "/renders/aerial-night.webp", caption: "Masterplan, aerial — night" },
  { src: "/renders/central-court-day.webp", caption: "Central court" },
  {
    src: "/renders/central-court-night.webp",
    caption: "Central court, after dark",
  },
  { src: "/renders/corridor-day.webp", caption: "Retail corridor" },
  { src: "/renders/fountain-day.webp", caption: "Water feature" },
  { src: "/renders/gate-day.webp", caption: "Arrival gate" },
  { src: "/renders/road-day-02.webp", caption: "Frontage road" },
  { src: "/renders/road-day-03.webp", caption: "Boulevard" },
  { src: "/renders/road-night.webp", caption: "Boulevard, after dark" },
];
