import type { DocPageSize } from './trendingEngine';

export type ResumeTemplateId =
  | 'classic-ats'
  | 'modern-accent'
  | 'executive-sidebar'
  | 'minimal-nordic'
  | 'tech-developer'
  | 'creative-bold';

export type ResumeFontId = 'sans' | 'serif' | 'mono';

export interface ResumeExperienceItem {
  role: string;
  company: string;
  location?: string;
  period: string;
  bullets: string;
}

export interface ResumeEducationItem {
  degree: string;
  school: string;
  year: string;
  details?: string;
}

export interface ResumeProjectItem {
  name: string;
  tech: string;
  link?: string;
  description: string;
}

export interface ResumeCertItem {
  name: string;
  issuer: string;
  year: string;
}

export interface ResumeLanguageItem {
  name: string;
  level: 'Native' | 'Fluent' | 'Professional' | 'Intermediate' | 'Basic';
}

export interface ExtendedResumeData {
  templateId: ResumeTemplateId;
  accentHex: string;
  fontId: ResumeFontId;
  pageSize: DocPageSize;
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  website: string;
  photoDataUrl?: string;
  summary: string;
  experience: ResumeExperienceItem[];
  education: ResumeEducationItem[];
  projects: ResumeProjectItem[];
  skills: string;
  certifications: ResumeCertItem[];
  languages: ResumeLanguageItem[];
  awards: string;
}

export interface ResumeTemplateMeta {
  id: ResumeTemplateId;
  name: string;
  tagline: string;
  atsRating: 'Best ATS' | 'ATS Friendly' | 'Balanced';
  layout: 'single' | 'sidebar' | 'banner';
}

export const RESUME_TEMPLATES: ResumeTemplateMeta[] = [
  {
    id: 'classic-ats',
    name: 'Classic ATS',
    tagline: 'Clean single-column parser gold standard',
    atsRating: 'Best ATS',
    layout: 'single',
  },
  {
    id: 'modern-accent',
    name: 'Modern Accent',
    tagline: 'Crisp colored header stripe with strong hierarchy',
    atsRating: 'Best ATS',
    layout: 'single',
  },
  {
    id: 'executive-sidebar',
    name: 'Executive Split',
    tagline: 'Two-column sidebar for skills & languages',
    atsRating: 'Balanced',
    layout: 'sidebar',
  },
  {
    id: 'minimal-nordic',
    name: 'Minimal Swiss',
    tagline: 'Centered typography with refined hairlines',
    atsRating: 'Best ATS',
    layout: 'single',
  },
  {
    id: 'tech-developer',
    name: 'Tech & Engineer',
    tagline: 'Highlights projects, stack & GitHub links',
    atsRating: 'ATS Friendly',
    layout: 'single',
  },
  {
    id: 'creative-bold',
    name: 'Creative Studio',
    tagline: 'Dark hero banner with standout accent tags',
    atsRating: 'Balanced',
    layout: 'banner',
  },
];

export const RESUME_ACCENTS: Array<{ name: string; hex: string }> = [
  { name: 'Crimson', hex: '#c23824' },
  { name: 'Cobalt', hex: '#1d4ed8' },
  { name: 'Emerald', hex: '#15803d' },
  { name: 'Indigo', hex: '#4338ca' },
  { name: 'Slate', hex: '#1e293b' },
  { name: 'Teal', hex: '#0f766e' },
];

export const RESUME_FONTS: Array<{ id: ResumeFontId; label: string; cssClass: string }> = [
  { id: 'sans', label: 'Modern Sans', cssClass: 'font-sans' },
  { id: 'serif', label: 'Classic Serif', cssClass: 'font-serif' },
  { id: 'mono', label: 'Tech Mono', cssClass: 'font-mono' },
];

export const SUMMARY_STARTERS: Array<{ label: string; text: string }> = [
  {
    label: 'Product Manager',
    text: 'Product leader with 7+ years scaling SaaS and browser-based tools globally. Focused on measurable retention, accessible UX, and cross-functional execution across remote teams.',
  },
  {
    label: 'Software Engineer',
    text: 'Full-stack engineer specializing in TypeScript, React, Node.js, and cloud infrastructure. Delivered high-traffic web apps with 99.9% uptime and sub-second load performance.',
  },
  {
    label: 'UI/UX Designer',
    text: 'Systems-minded product designer creating WCAG 2.2 AA accessible interfaces, scalable design tokens, and streamlined user journeys for web and mobile products.',
  },
  {
    label: 'Fresh Graduate',
    text: 'Motivated Computer Science graduate with hands-on internship and academic project experience in web development, data analysis, and collaborative agile delivery.',
  },
];

export const RESUME_STARTER_PROFILES: Record<string, { label: string; data: ExtendedResumeData }> = {
  pm: {
    label: 'Product Manager',
    data: {
      templateId: 'modern-accent',
      accentHex: '#c23824',
      fontId: 'sans',
      pageSize: 'a4',
      fullName: 'Maya Patel',
      headline: 'Senior Product Manager',
      email: 'maya.patel@example.com',
      phone: '+44 20 7946 0000',
      location: 'London, UK',
      linkedin: 'linkedin.com/in/mayapatel',
      website: 'mayapatel.work',
      summary:
        'Product leader with 7+ years scaling SaaS and browser-based productivity tools across international markets. Focused on accessible UX, rapid experimentation, and measurable retention.',
      experience: [
        {
          role: 'Lead Product Manager',
          company: 'Northbridge Cloud',
          location: 'London / Remote',
          period: '2023 – Present',
          bullets:
            'Launched free browser document suite used across 40+ countries\nImproved mobile completion rate by 31% through WCAG 2.2 redesign\nCoordinated engineering, SEO, and design teams across 4 time zones',
        },
        {
          role: 'Product Manager',
          company: 'ClearDocs Inc.',
          location: 'Manchester, UK',
          period: '2020 – 2023',
          bullets:
            'Shipped collaborative workflow tools reducing customer turnaround time by 45%\nOwned quarterly roadmaps, pricing experiments, and retention analytics',
        },
      ],
      education: [
        {
          degree: 'B.Sc. Computer Science',
          school: 'University of Manchester',
          year: '2019',
          details: 'First Class Honours',
        },
      ],
      projects: [
        {
          name: 'Global Onboarding Revamp',
          tech: 'Mixpanel, Figma, A/B Testing',
          link: 'mayapatel.work/onboarding',
          description: 'Reduced first-session drop-off by 28% across 6 localized regions.',
        },
      ],
      skills: 'Product Strategy, UX Design, Accessibility (WCAG 2.2), Technical SEO, SQL, React, Agile Delivery, Analytics',
      certifications: [
        { name: 'Certified Scrum Product Owner (CSPO)', issuer: 'Scrum Alliance', year: '2022' },
      ],
      languages: [
        { name: 'English', level: 'Native' },
        { name: 'Hindi', level: 'Fluent' },
      ],
      awards: 'Product Leader of the Year Nominee (2024) · Speaker at UX London (2025)',
    },
  },
  engineer: {
    label: 'Software Engineer',
    data: {
      templateId: 'tech-developer',
      accentHex: '#1d4ed8',
      fontId: 'sans',
      pageSize: 'a4',
      fullName: 'Arjun Sharma',
      headline: 'Senior Full-Stack Engineer',
      email: 'arjun.sharma@example.com',
      phone: '+1 415 555 0192',
      location: 'San Francisco, CA',
      linkedin: 'linkedin.com/in/arjunsharma',
      website: 'github.com/arjunsharma',
      summary:
        'Full-stack engineer with 6+ years building high-performance TypeScript, React, and distributed backend systems. Passionate about clean architecture, browser-local tooling, and developer velocity.',
      experience: [
        {
          role: 'Senior Software Engineer',
          company: 'Verge Platforms',
          location: 'San Francisco, CA',
          period: '2022 – Present',
          bullets:
            'Architected real-time PDF rendering pipeline processing 1.2M+ docs/month locally\nCut Core Web Vitals LCP by 42% through code splitting and edge caching\nMentored 5 junior engineers across code review and system design clinics',
        },
        {
          role: 'Software Engineer',
          company: 'Pulse Systems',
          location: 'Austin, TX',
          period: '2019 – 2022',
          bullets:
            'Built REST and GraphQL APIs serving 80k daily active enterprise users\nAutomated CI/CD pipelines cutting deployment errors by 60%',
        },
      ],
      education: [
        {
          degree: 'M.S. Software Engineering',
          school: 'University of Texas at Austin',
          year: '2019',
          details: 'GPA: 3.9/4.0',
        },
      ],
      projects: [
        {
          name: 'PDFKit Browser Engine',
          tech: 'TypeScript, pdf-lib, WebAssembly',
          link: 'github.com/arjunsharma/pdfkit',
          description: 'Open-source library for fast client-side PDF merging, splitting, and annotation.',
        },
        {
          name: 'SchemaGuard CLI',
          tech: 'Node.js, Zod, Vitest',
          link: 'github.com/arjunsharma/schemaguard',
          description: 'Zero-dependency JSON validation CLI with 1,800+ GitHub stars.',
        },
      ],
      skills: 'TypeScript, React, Next.js, Node.js, PostgreSQL, Firebase, Docker, AWS, Tailwind CSS, Vitest, CI/CD',
      certifications: [
        { name: 'AWS Certified Solutions Architect', issuer: 'Amazon Web Services', year: '2024' },
      ],
      languages: [
        { name: 'English', level: 'Fluent' },
        { name: 'Hindi', level: 'Native' },
      ],
      awards: 'Winner — Global FinTech Hackathon (2023)',
    },
  },
  marketing: {
    label: 'Marketing & Growth',
    data: {
      templateId: 'creative-bold',
      accentHex: '#0f766e',
      fontId: 'sans',
      pageSize: 'a4',
      fullName: 'Elena Rossi',
      headline: 'Growth Marketing Lead',
      email: 'elena.rossi@example.com',
      phone: '+39 02 5550 1423',
      location: 'Milan, Italy',
      linkedin: 'linkedin.com/in/elenarossi',
      website: 'elenarossi.co',
      summary:
        'Data-driven growth marketer experienced in international SEO, lifecycle campaigns, and conversion optimization. Scaled organic acquisition across 18 European and North American markets.',
      experience: [
        {
          role: 'Growth Marketing Manager',
          company: 'Veloce Digital',
          location: 'Milan, Italy',
          period: '2022 – Present',
          bullets:
            'Grew organic search traffic by 210% YoY via multilingual landing hubs\nReduced customer acquisition cost by 27% across paid search and social\nBuilt automated email onboarding sequences lifting trial conversion by 19%',
        },
        {
          role: 'SEO & Content Specialist',
          company: 'Nordic Media Group',
          location: 'Amsterdam, NL',
          period: '2019 – 2022',
          bullets:
            'Managed content roadmap generating 450k monthly organic sessions\nImplemented structured data (JSON-LD) increasing rich snippet CTR by 24%',
        },
      ],
      education: [
        {
          degree: 'M.Sc. Marketing & Analytics',
          school: 'Bocconi University',
          year: '2019',
          details: 'Cum Laude',
        },
      ],
      projects: [
        {
          name: 'EMEA Localization Playbook',
          tech: 'GA4, Ahrefs, HubSpot',
          description: 'Framework deployed across 6 country teams standardizing SEO briefs.',
        },
      ],
      skills: 'Technical SEO, Content Strategy, GA4, Google Ads, HubSpot, CRO, Email Automation, Copywriting',
      certifications: [
        { name: 'Google Analytics Certification', issuer: 'Google Skillshop', year: '2025' },
      ],
      languages: [
        { name: 'Italian', level: 'Native' },
        { name: 'English', level: 'Fluent' },
        { name: 'French', level: 'Intermediate' },
      ],
      awards: 'European Search Awards Shortlist (2024)',
    },
  },
  graduate: {
    label: 'Fresh Graduate',
    data: {
      templateId: 'minimal-nordic',
      accentHex: '#4338ca',
      fontId: 'serif',
      pageSize: 'a4',
      fullName: 'Noah Kim',
      headline: 'Junior Web Developer & CS Graduate',
      email: 'noah.kim@example.com',
      phone: '+82 2 555 0148',
      location: 'Seoul / Remote',
      linkedin: 'linkedin.com/in/noahkim',
      website: 'noahkim.dev',
      summary:
        'Detail-oriented Computer Science graduate with practical internship experience building responsive web interfaces and REST APIs. Eager to contribute to accessible, user-first software teams.',
      experience: [
        {
          role: 'Frontend Developer Intern',
          company: 'BrightWave Labs',
          location: 'Seoul, South Korea',
          period: 'Summer 2025',
          bullets:
            'Built reusable React dashboard components using Tailwind CSS and TypeScript\nFixed 18 accessibility issues to achieve full keyboard navigation compliance',
        },
      ],
      education: [
        {
          degree: 'B.S. Computer Science',
          school: 'Yonsei University',
          year: '2026',
          details: 'GPA: 3.8/4.0 · Dean’s List',
        },
      ],
      projects: [
        {
          name: 'StudyFlow Planner',
          tech: 'React, Firebase, Vite',
          link: 'github.com/noahkim/studyflow',
          description: 'Task and exam scheduler used by 300+ classmates with offline sync.',
        },
        {
          name: 'CleanCSV Visualizer',
          tech: 'TypeScript, Chart.js',
          description: 'Instant browser CSV parser generating shareable summary charts.',
        },
      ],
      skills: 'JavaScript, TypeScript, React, HTML/CSS, Tailwind CSS, Python, Git, SQL, REST APIs',
      certifications: [
        { name: 'Responsive Web Design Certification', issuer: 'freeCodeCamp', year: '2024' },
      ],
      languages: [
        { name: 'Korean', level: 'Native' },
        { name: 'English', level: 'Fluent' },
      ],
      awards: 'University Capstone Excellence Award (2026)',
    },
  },
  blank: {
    label: 'Start Blank',
    data: {
      templateId: 'classic-ats',
      accentHex: '#1e293b',
      fontId: 'sans',
      pageSize: 'a4',
      fullName: '',
      headline: '',
      email: '',
      phone: '',
      location: '',
      linkedin: '',
      website: '',
      summary: '',
      experience: [{ role: '', company: '', location: '', period: '', bullets: '' }],
      education: [{ degree: '', school: '', year: '', details: '' }],
      projects: [],
      skills: '',
      certifications: [],
      languages: [],
      awards: '',
    },
  },
};

export function composeContactLine(data: ExtendedResumeData): string {
  return [data.email, data.phone, data.location, data.linkedin, data.website]
    .map((s) => s.trim())
    .filter(Boolean)
    .join('  |  ');
}

export interface AtsCheckResult {
  score: number;
  checks: Array<{ label: string; pass: boolean; tip: string }>;
}

export function evaluateAtsReadiness(data: ExtendedResumeData): AtsCheckResult {
  const hasContact = Boolean(data.fullName.trim() && data.email.trim() && data.phone.trim());
  const summaryWords = data.summary.trim().split(/\s+/).filter(Boolean).length;
  const hasGoodSummary = summaryWords >= 15 && summaryWords <= 90;
  const metricLines = [
    ...data.experience.flatMap((e) => e.bullets.split('\n')),
    ...data.projects.map((p) => p.description || ''),
  ]
    .map((l) => l.trim())
    .filter(Boolean);
  const hasMetrics = metricLines.some((l) => /\d+%|\$|\d+x|\d+\+|\d{2,}/.test(l));
  const hasExperience = data.experience.some((e) => e.role.trim() && e.company.trim());
  const hasEducation = data.education.some((e) => e.degree.trim() && e.school.trim());
  const skillCount = data.skills.split(',').map((s) => s.trim()).filter(Boolean).length;
  const hasSkills = skillCount >= 5;

  const checks = [
    { label: 'Name, email & phone present', pass: hasContact, tip: 'Add full name, email, and phone in Personal.' },
    { label: 'Concise summary (15–90 words)', pass: hasGoodSummary, tip: `Currently ${summaryWords} words.` },
    { label: 'Work experience listed', pass: hasExperience, tip: 'Include at least one role and company.' },
    { label: 'Quantified impact metrics', pass: hasMetrics, tip: 'Add numbers (e.g. "31%", "2x", "$10k").' },
    { label: 'Education section filled', pass: hasEducation, tip: 'Add degree and institution.' },
    { label: '5+ searchable skills', pass: hasSkills, tip: `Currently ${skillCount} skill(s).` },
  ];

  const passed = checks.filter((c) => c.pass).length;
  return { score: Math.round((passed / checks.length) * 100), checks };
}
