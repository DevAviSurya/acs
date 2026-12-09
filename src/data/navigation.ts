export interface NavItem {
	label: string;
	href: string;
	/** Renders as a click-to-open mega menu button (see
	 * ServicesMegaMenu.astro) instead of a plain link. Footer ignores this —
	 * it only ever renders plain links. */
	megaMenu?: boolean;
}

// Primary navigation shared by the Header and Footer. Routes correspond to
// the page files already scaffolded under src/pages/.
export const mainNav: NavItem[] = [
	{ label: 'Home', href: '/' },
	{ label: 'Services', href: '/services', megaMenu: true },
	{ label: 'Portfolio', href: '/portfolio' },
	{ label: 'About', href: '/about' },
	{ label: 'Contact', href: '/connect' },
];
