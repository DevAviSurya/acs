import { allServices } from './services';

export interface PortfolioProject {
  slug: string;
  title: string;
  type: string;
  description: string;
  categories: string[];
  deliverables?: string[];
  technologies?: string[];
  website?: string;
  image?: string;
  imageAlt?: string;
}

export const portfolioProjects: PortfolioProject[] = [
  {
    slug: 'educational-site',
    title: 'Ascend Professional Institute',
    type: 'Education & Professional Development',
    description: 'Designed and developed a responsive website for an online professional training institute, showcasing its courses and making program information accessible to working professionals.',
    categories: ['website'],
    deliverables: ['Website Design', 'Website Development', 'Responsive Design'],
    website: 'https://ascendlearning.courses/',
    image: '/images/projects/ascend-desktop.webp',
    imageAlt: 'Homepage of the Ascend Professional Institute website',
  },
  {
    slug: 'maddythinks',
    title: 'MaddyThinks',
    type: 'Travel, Lifestyle & Digital Publishing',
    description: 'Created a cohesive digital brand and publishing experience for a travel and lifestyle blog, combining original logo design, custom WordPress development, search engine optimization and Google AdSense integration.',
    categories: ['website', 'graphic-design-printing', 'seo-aeo'],
    deliverables: ['Logo Design', 'Website Design', 'Website Development', 'Custom WordPress Theme', 'SEO', 'Google AdSense Integration'],
    technologies: ['WordPress', 'PHP', 'CSS'],
    website: 'https://maddythinks.ca/',
    image: '/images/projects/maddythinks-desktop.webp',
    imageAlt: 'Homepage of the MaddyThinks travel and lifestyle blog',
  },
];

export const portfolioFilters = [
  { slug: 'all', label: 'All' },
  ...allServices.map((service) => ({ slug: service.slug, label: service.title })),
];

export const serviceBySlug = new Map(allServices.map((service) => [service.slug, service]));
