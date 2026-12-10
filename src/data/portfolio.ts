import { allServices } from './services';

export interface PortfolioProject {
	slug: string;
	title: string;
	type: string;
	description: string;
	/** Service slugs this project draws on — the first is treated as primary (icon + link target). */
	categories: string[];
	/**
	 * Optional real screenshot, shown in place of the placeholder icon.
	 * Path relative to /public, e.g. '/images/projects/corporate-site-rebuild.webp'
	 * (drop the file in public/images/projects/ first — same approach as the
	 * Ascend screenshots used in WebsiteHeroVisual.astro).
	 */
	image?: string;
	/** Required alongside `image`: describes what the screenshot shows. */
	imageAlt?: string;
}

// Illustrative placeholders representing the kind of work Attribute delivers —
// shown until real case studies are ready to swap in (see FeaturedProjects.astro,
// which uses the same placeholder approach on the homepage).
export const portfolioProjects: PortfolioProject[] = [
	{
		slug: 'educational-site',
		title: 'Educational site',
		type: 'Website Build',
		description: 'We created website for newly started online courses specially designed for working professionals.',
		categories: ['website'],
		image: '/images/projects/ascend-desktop.webp',
		imageAlt: 'Homepage of the Ascend Professional Institute website',
	},
	// {
	// 	slug: 'ai-lead-assistant',
	// 	title: 'AI lead-qualification assistant',
	// 	type: 'Workflow automation',
	// 	description: 'A chatbot and automation layer that qualifies inbound leads and routes them to the right team before a human gets involved.',
	// 	categories: ['ai-integration'],
	// },
	// {
	// 	slug: 'ai-enhanced-website',
	// 	title: 'AI-enhanced website rebuild',
	// 	type: 'Website + AI',
	// 	description: 'A new company website paired with an AI chatbot and lead-qualification workflow, launched together as one project.',
	// 	categories: ['website', 'ai-integration'],
	// },
	// {
	// 	slug: 'search-visibility-program',
	// 	title: 'Search & AI-answer visibility program',
	// 	type: 'SEO & AEO',
	// 	description: 'A technical SEO and answer-engine optimization program that moved a client onto page one and into AI answer results.',
	// 	categories: ['seo-aeo'],
	// },
	// {
	// 	slug: 'multi-channel-growth-campaign',
	// 	title: 'Multi-channel growth campaign',
	// 	type: 'Campaign',
	// 	description: 'Paid and organic campaigns built around a clear funnel, with reporting tied to pipeline rather than just clicks.',
	// 	categories: ['digital-marketing'],
	// },
	// {
	// 	slug: 'search-visibility-overhaul',
	// 	title: 'Search visibility overhaul',
	// 	type: 'SEO + Marketing',
	// 	description: 'An SEO and AEO strategy paired with paid and organic campaigns, moving a client to page one and into AI answer results.',
	// 	categories: ['seo-aeo', 'digital-marketing'],
	// },
	// {
	// 	slug: 'brand-identity-system',
	// 	title: 'Brand identity & collateral system',
	// 	type: 'Brand refresh',
	// 	description: 'A refreshed visual identity carried through business cards, signage and large-format print for a growing team.',
	// 	categories: ['graphic-design-printing'],
	// },
	// {
	// 	slug: 'onboarding-merchandise-kit',
	// 	title: 'Onboarding & event merchandise kit',
	// 	type: 'Merchandise rollout',
	// 	description: 'Branded apparel and welcome kits sourced, decorated and delivered for new hires and client events.',
	// 	categories: ['corporate-merchandising'],
	// },
	// {
	// 	slug: 'brand-refresh-merchandise-rollout',
	// 	title: 'Brand refresh & merchandise rollout',
	// 	type: 'Design + Merchandise',
	// 	description: 'A new visual identity carried through printed collateral, onboarding kits and event merchandise.',
	// 	categories: ['graphic-design-printing', 'corporate-merchandising'],
	// },
];

export const portfolioFilters = [
	{ slug: 'all', label: 'All' },
	...allServices.map((service) => ({ slug: service.slug, label: service.title })),
];

export const serviceBySlug = new Map(allServices.map((service) => [service.slug, service]));
