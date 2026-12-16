/// <reference types="vite/client" />

interface ImportMetaEnv {
	readonly ENDPOINT?: string;
	readonly MODULE?: string;
	readonly APP?: string;
	readonly ACCESS_KEY?: string;
	readonly SECRET_KEY?: string;
}

interface ImportMeta {
	readonly env: ImportMetaEnv;
}
