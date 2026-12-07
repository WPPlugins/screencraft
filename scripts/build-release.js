/**
 * Build a clean WordPress.org / Freemius distribution ZIP archive honoring .distignore.
 */
const fs = require( 'fs' );
const path = require( 'path' );
const AdmZip = require( 'adm-zip' );
const { sync: glob } = require( 'fast-glob' );

const rootDir = path.resolve( __dirname, '..' );
const isFreeOnly = process.argv.includes( '--free' );
const zipName = isFreeOnly ? 'screencraft-free.zip' : 'screencraft.zip';
const outPath = path.join( rootDir, zipName );

const ignorePatterns = [
	'.git/**',
	'.github/**',
	'.gitignore',
	'.distignore',
	'.editorconfig',
	'.eslintrc*',
	'.stylelintrc*',
	'.prettierrc*',
	'.DS_Store',
	'tests/**',
	'test-results/**',
	'playwright-report/**',
	'playwright.config.*',
	'node_modules/**',
	'src/**',
	'scripts/**',
	'package.json',
	'package-lock.json',
	'composer.json',
	'composer.lock',
	'*.zip',
];

if ( isFreeOnly ) {
	ignorePatterns.push( 'pro/**' );
}

const files = glob( [ '**/*' ], {
	cwd: rootDir,
	dot: false,
	onlyFiles: true,
	ignore: ignorePatterns,
} );

// Extra safeguard: never include any hidden dot-prefixed file or folder segment.
const cleanFiles = files.filter(
	( relPath ) => ! relPath.split( '/' ).some( ( seg ) => seg.startsWith( '.' ) )
);

const zip = new AdmZip();
for ( const relPath of cleanFiles ) {
	const absPath = path.join( rootDir, relPath );
	const dirInZip = path.dirname( relPath );
	const zipFolder =
		dirInZip === '.' ? 'screencraft/' : `screencraft/${ dirInZip }/`;
	zip.addLocalFile( absPath, zipFolder );
}

zip.writeZip( outPath );
process.stdout.write(
	`Created ${ zipName } with ${ cleanFiles.length } files.\n`
);
