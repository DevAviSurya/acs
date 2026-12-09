import { serviceCategories, allServices } from './services';
import { industries } from './industries';

export interface Stat {
	value: number;
	suffix?: string;
	title: string;
	description: string;
}

// Shared by any section with a stat row (e.g. home/Intro, about/AboutStats) so
// the same real numbers appear consistently across pages.
export const companyStats: Stat[] = [
	{ value: 10, suffix: '+', title: 'Clients', description: 'Clients served' },
	{ value: 20, suffix: '+', title: 'Projects', description: 'Projects delivered' },
	{ value: industries.length, title: 'Verticals', description: 'Industry verticals' },
	{ value: allServices.length, title: 'Disciplines', description: 'Disciplines under one roof' },
	{ value: serviceCategories.length, title: 'Solutions', description: 'Connected solution groups' },
	{ value: 1, title: 'Contact', description: 'Point of contact, start to finish' },
];
