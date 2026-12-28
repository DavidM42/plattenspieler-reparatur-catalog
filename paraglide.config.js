// GitHub Pages liegt unter /<repo-name>, der Workflow setzt BASE_PATH
export const base = process.env.BASE_PATH ?? '';

const origin = ':protocol://:domain(.*)::port?';

/** @type {import('@inlang/paraglide-js').CompilerOptions} */
export const paraglide = {
	project: './project.inlang',
	outdir: './src/lib/paraglide',
	// Die Sprache steht nur in der Adresse: Deutsch unter /, Englisch unter /en/. So geht es ohne Server.
	strategy: ['url', 'baseLocale'],
	urlPatterns: [
		{
			pattern: `${origin}${base}/:path(.*)?`,
			localized: [
				['en', `${origin}${base}/en/:path(.*)?`],
				['de', `${origin}${base}/:path(.*)?`]
			]
		}
	],
	emitTsDeclarations: true
};
