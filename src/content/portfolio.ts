/**
 * Everything the site says about its owner, and the only file to edit to change it.
 * The boards on the four terminals, the cockpit's screens and keys, the pages beside the
 * city, the search in the computer and the plain page at /portfolio are all drawn
 * from these lists.
 *
 * Every fact is from the owner's resume (`public/resume.pdf`), but for the aviation and travel,
 * which are from `docs/IDEA.md`. Nothing here is to be made up: a field that is not known stays
 * empty and is left out, and 'PLACEHOLDER' gets a stand-in. Lists can be any
 * length; a board has six rows of 26 letters, and there is a key for the first twelve projects.
 * What a project measured is part of its text, and not a figure beside it: the owner wants the
 * projects read as projects, and what is put in front is what they won.
 * Leave a link's `href` empty until it is real: it is then shown as plain text.
 */
export interface Link {
  readonly label: string;
  readonly href: string;
}

export interface Project {
  readonly name: string;
  readonly year: string;
  /** One line. What it is, for somebody who will read nothing else. */
  readonly summary: string;
  /** What the owner did on it, if it was not all of it. */
  readonly role: string;
  /** Paragraphs: the problem, what was built, what came of it. */
  readonly body: readonly string[];
  /** Spelled as they are in SKILLS, which is how a skill finds its projects. */
  readonly skills: readonly string[];
  readonly links: readonly Link[];
  /** File in `public/`, or empty for none. */
  readonly image: string;
}

export interface Award {
  readonly what: string;
  /** Its own name, which is what a board has room for the beginning of. */
  readonly event: string;
  readonly by: string;
  readonly note: string;
  readonly when: string;
  readonly project: string;
}

export interface SkillGroup {
  readonly name: string;
  readonly skills: readonly string[];
}

/** A job, a degree, anything with a beginning and an end. */
export interface Post {
  readonly what: string;
  readonly where: string;
  readonly when: string;
  readonly body: readonly string[];
}

export interface Contact {
  readonly label: string;
  readonly value: string;
  readonly href: string;
}

export const PROFILE = {
  name: 'Garv Nanda',
  role: 'Machine learning and AI agent security',
  /** One or two sentences, shown first everywhere. */
  summary: 'I study Computer Science in New Delhi and build machine learning systems end to end, from training and evaluation to deployed demos.',
  /** Paragraphs under it on the ABOUT page. */
  about: [
    'My focus is AI agent security and model interpretability: looking inside a model while it works, and stopping an agent before it does something it was tricked into. I am a 5x hackathon winner.',
    'Away from the keyboard it is aviation and travel. That is why this portfolio is a city you fly around, and not a page you scroll.',
  ],
  /** Path or address of a CV. Empty until there is one. */
  cv: '/resume.pdf',
};

/**
 * The first places, all of them called Winner, and then the runners-up; newest first in each.
 * `project` is spelled as it is in PROJECTS, which is how the two find each other.
 */
export const WON = 'Winner';
export const AWARDS: readonly Award[] = [
  { what: WON, event: 'INNOVORTEX 4.0', by: 'TechNeeds IGDTUW', note: '', when: 'Nov 2026', project: 'Karigar' },
  { what: WON, event: 'Hacktoberfest Hack Day 2026', by: 'GDG on Campus USICT \u00d7 MLH', note: '', when: 'Oct 2026', project: 'Anchor' },
  { what: WON, event: 'Ctrl+Alt+Vibe', by: 'MSIT', note: 'SmoothSend Sponsorship Track', when: 'Feb 2026', project: 'BundleFlow' },
  { what: '1st Runner-Up', event: 'The Corporate Glitch \u201926', by: 'Builders Hub at Paytm, Delhi', note: '4,000+ registrations', when: 'Nov 2026', project: 'Anchor' },
  { what: '1st Runner-Up', event: 'VisionX Hackathon', by: 'GeeksforGeeks', note: '', when: 'Mar 2026', project: 'DevLens' },
];

const github = (repo: string): readonly Link[] => [{ label: 'Code on GitHub', href: `https://github.com/garvnanda/${repo}` }];

export const PROJECTS: readonly Project[] = [
  {
    name: 'Anchor',
    year: 'Oct \u2013 Nov 2026',
    summary: 'A prompt-injection firewall for AI agents.',
    role: '',
    body: [
      'An open-source security framework that reads the activations of an open-weight model to detect prompt injection hidden in web pages and tool outputs, and blocks protected tool calls before they run.',
      'The detector is a linear probe on the activations of Qwen2.5-0.5B. On a held-out test set it reaches an AUROC of 0.998, where a keyword filter reaches 0.556, and it catches the injections that have no trigger words in them at all.',
      'Anchor is published on npm, with integrations for OpenCode and OpenClaw.',
    ],
    skills: ['LLMs (Qwen, Llama)', 'LLM Agents & Tool Calling'],
    links: github('anchor'),
    image: '',
  },
  {
    name: 'Karigar',
    year: 'Nov 2026',
    summary: 'A multi-agent AI jewellery designer.',
    role: '',
    body: [
      'Turns a request in Hinglish or English into three castable 3D designs, each solved to the customer\u2019s gold weight to a tenth of a gram, with a rendered preview and an itemised quote from the day\u2019s gold rate.',
      'It generates and edits Blender meshes, and checks with ray-cast thickness tests that they can be cast. The agents run on the Nonilion platform.',
    ],
    skills: ['Multi-Agent Systems', 'Blender (bpy)', 'Python'],
    links: github('karigar'),
    image: '',
  },
  {
    name: 'HORIZON',
    year: 'Sep \u2013 Oct 2026',
    summary: 'Predictive network-attack forecasting.',
    role: '',
    body: [
      'A world-model cyber-defence system, an LSTM with a Mixture Density Network, that learns how each host on a network behaves from CIC-IDS2017. It forecasts the probability of an attack twenty minutes ahead, instead of only classifying current traffic.',
      'It flags unseen attacks by how much they surprise the forecast, simulates counterfactual responses (isolate, or do nothing), and warns early of multi-stage campaigns such as scan-to-DDoS. Served through a FastAPI backend and a React dashboard.',
    ],
    skills: ['LSTM', 'Mixture Density Networks', 'FastAPI', 'React', 'Python'],
    links: github('horizon'),
    image: '',
  },
  {
    name: 'DeepSight',
    year: 'Sep \u2013 Oct 2026',
    summary: 'Finds and geotags man-made debris in seabed sonar.',
    role: '',
    body: [
      'A review console for sonar surveys. It parses raw side-scan sonar (XTF) files, detects man-made debris, and geotags each target with latitude and longitude, an error radius, and its real-world size.',
      'I trained and compared YOLOv8s and YOLO11s detectors. The backend is FastAPI, with waterfall playback over WebSockets and a Leaflet map.',
    ],
    skills: ['YOLO', 'FastAPI', 'WebSockets', 'Python'],
    links: github('deepsight'),
    image: '',
  },
  {
    name: 'PromotionGuard',
    year: 'Aug 2026',
    summary: 'Governed ML deployment by an autonomous agent.',
    role: '',
    body: [
      'An autonomous agent that runs a full ML model-promotion pipeline unattended. Every tool call is checked against a signed execution plan through ArmorIQ\u2019s SDK, instead of a keyword filter.',
      'Tampering with the evaluation set is blocked outright, and anything beyond its authority, such as promoting to production, goes to a human for approval, with a full audit trail. Built on FastMCP tool servers and deployed as a live demo.',
    ],
    skills: ['MCP', 'LLM Agents & Tool Calling', 'Python'],
    links: github('automate-india'),
    image: '',
  },
  {
    name: 'DevLens',
    year: '2026',
    summary: 'A navigator for getting to know a codebase.',
    role: '',
    body: ['Codebase onboarding built on retrieval-augmented generation, with AWS Titan and ChromaDB.'],
    skills: ['RAG', 'ChromaDB', 'AWS'],
    links: [],
    image: '',
  },
  {
    name: 'BundleFlow',
    year: '2026',
    summary: 'Gasless group payments on Aptos.',
    role: '',
    body: ['Group payments on the Aptos blockchain without gas fees for the people paying, built with React and TypeScript.'],
    skills: ['Aptos', 'React', 'TypeScript'],
    links: [],
    image: '',
  },
];

/** Four of them: there are four keys. A screen shows the first five of each. */
export const SKILLS: readonly SkillGroup[] = [
  { name: 'LLMs and agents', skills: ['LLM Agents & Tool Calling', 'Multi-Agent Systems', 'MCP', 'RAG', 'LLMs (Qwen, Llama)', 'Hugging Face Transformers', 'ChromaDB', 'OpenRouter'] },
  { name: 'Machine learning', skills: ['PyTorch', 'scikit-learn', 'CNN', 'LSTM', 'Mixture Density Networks', 'YOLO', 'OpenCV', 'Image Processing', 'NLP', 'pandas', 'NumPy'] },
  { name: 'Languages and frontend', skills: ['Python', 'TypeScript', 'C', 'C++', 'Java', 'React', 'Three.js', 'Vite', 'Tailwind CSS'] },
  { name: 'Backend, cloud and tools', skills: ['FastAPI', 'WebSockets', 'REST APIs', 'AWS', 'Blender (bpy)', 'Pydantic', 'pytest', 'Vercel', 'Render', 'Aptos', 'Git', 'GitHub'] },
];

/** What goes by on the start screen: names of much the same length, as they are said and not as the list above spells them. */
export const SHOWN_SKILLS = ['Python', 'PyTorch', 'FastAPI', 'OpenCV', 'ChromaDB', 'Agents', 'pandas', 'Pydantic', 'Three.js', 'Blender', 'GitHub', 'Vercel'] as const;

export const EXPERIENCE: readonly Post[] = [
  {
    what: 'AI & ML Intern',
    where: 'DRDO, Solid State Physics Laboratory (SSPL)',
    when: 'Jun \u2013 Jul 2026',
    body: [
      'Benchmarked 5 denoising filters and 5 enhancement techniques, 36 configurations in all, on 100 FLIR ADAS thermal images.',
      'Established Tenengrad as the measure of edge quality, after finding Variance-of-Laplacian unreliable on thermal data.',
      'Selected the two-stage pipeline, Non-Local Means and then Unsharp Masking, that feeds the team\u2019s CNN enhancement model. That order improved SSIM by 7.4% and Tenengrad by 12.4% over the reverse, to a final SSIM of 0.959 and Tenengrad of 5011, against a baseline of 3880.',
    ],
  },
  {
    what: 'Technical Analyst',
    where: 'Enterminal Market Pvt Ltd, part-time',
    when: 'Oct 2024 \u2013 Mar 2026',
    body: [
      'Set up, tested and rolled out internal tools, from CRM workflows to WhatsApp and email automation, and trained the people who use them.',
      'Built and hosted 2 static websites, and was the primary technical contact for troubleshooting and system monitoring.',
    ],
  },
];
export const EDUCATION: readonly Post[] = [
  {
    what: 'B.Tech, Computer Science & Engineering',
    where: 'Maharaja Agrasen Institute of Technology (GGSIPU), New Delhi',
    when: '2024 \u2013 2028',
    body: ['CGPA 9.42. Expected to finish in 2028.'],
  },
  { what: 'Machine Learning Specialization', where: 'Stanford Online & DeepLearning.AI, on Coursera', when: 'Aug 2026', body: [] },
  { what: 'AI Ethics', where: 'Kaggle', when: 'Aug 2026', body: [] },
];

export const CONTACT: readonly Contact[] = [
  { label: 'EMAIL', value: 'garvnanda326@gmail.com', href: 'mailto:garvnanda326@gmail.com' },
  { label: 'GITHUB', value: 'github.com/garvnanda', href: 'https://github.com/garvnanda' },
  { label: 'LINKEDIN', value: 'linkedin.com/in/garv-nanda-4106b6336', href: 'https://www.linkedin.com/in/garv-nanda-4106b6336' },
];

/**
 * Folded away under the other ways to get in touch, and on no board, screen or search: the owner
 * wants it there for whoever looks for it, and not on show. Empty, there is no such line.
 */
export const PHONE = '+91 93191 48946';

/**
 * The place whose sky the LIVE setting shows, to one decimal: near enough for the weather and
 * no nearer. If it is null, LIVE asks visitors where they are and shows them their own.
 */
export const SKY_AT: { readonly name: string; readonly latitude: number; readonly longitude: number } | null = { name: 'New Delhi', latitude: 28.6, longitude: 77.2 };

/**
 * What there is to read, in the order it is read, and which of the four places in the city
 * it is kept at: see `PADS` in `sim/pad.ts`. The first of the sections at a place is what
 * the place is called.
 */
export const SECTIONS = [
  { id: 'about', label: 'ABOUT', pad: 0 },
  { id: 'education', label: 'EDUCATION', pad: 1 },
  { id: 'experience', label: 'EXPERIENCE', pad: 1 },
  { id: 'projects', label: 'PROJECTS', pad: 2 },
  { id: 'awards', label: 'ACHIEVEMENTS', pad: 3 },
  { id: 'skills', label: 'SKILLS', pad: 0 },
  { id: 'contact', label: 'CONTACT', pad: 3 },
] as const;
export type SectionId = (typeof SECTIONS)[number]['id'];

/** The pages there are, in the order they are read: the first at each of the four places, and how to get in touch. */
export const PAGES = ['about', 'education', 'projects', 'awards', 'contact'] as const satisfies readonly SectionId[];

/** What each of the four places is called wherever there is room for it. A small screen says the first section kept there. */
export const PLACES = ['About', 'Education + Experience', 'Projects', 'Achievements'] as const;
