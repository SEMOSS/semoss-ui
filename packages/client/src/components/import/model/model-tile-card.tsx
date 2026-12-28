import { EngineSubtypeIcon, ImportTile } from "@semoss/shared";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import { formatToDataTestId } from "@semoss/utility/text";
import { getImportInitials } from "../shared/import-form.utils";
import type { ModelVersionDefinition } from "./model-import.constants";

type Model = ModelVersionDefinition;

const normalizeEngineKey = (value?: string) =>
	(value || "").trim().replace(/\W+/g, "_").toUpperCase();

// Defensive provider->subtype translation used only as a last-resort tile fallback.
// Normal tile icon resolution should come from model.icon/modelBrand first.
const MODEL_PROVIDER_SUBTYPE_BY_NAME: Record<string, string> = {
	OpenAI: "OPEN_AI",
	"Google Gemini": "VERTEX",
	"Azure OpenAI": "AZURE_OPEN_AI",
	Anthropic: "CLAUDE",
	"AWS Bedrock": "BEDROCK",
	"NVIDIA NIM": "NEMO",
	"Self Hosted": "HUGGINGFACE",
	Perplexity: "PERPLEXITY",
	xAI: "GROK",
	Embedded: "BRAIN",
	"Model Router": "MODEL_ROUTER",
};

const MODEL_SUBTYPE_BY_ICON_FILE_NAME: Record<string, string> = {
	"AZURE_OPEN_AI.svg": "AZURE_OPEN_AI",
	"BEDROCK.svg": "BEDROCK",
	"BRAIN.png": "BRAIN",
	"CLAUDE_AI.svg": "CLAUDE",
	"FALCON_AI.png": "FALCON",
	"FLAN.jpg": "FLAN_T5_LARGE",
	"GEMINI_COLOR.svg": "GEMINI",
	"GROK.svg": "GROK",
	"HUGGINGFACE_COLOR.svg": "HUGGINGFACE",
	"META_COLOR.svg": "META",
	"MISTRAL_AI.svg": "MISTRAL_AI",
	"model_routing.svg": "MODEL_ROUTER",
	"MOSAIC.png": "MOSAIC_ML",
	"NEMO.png": "NEMO",
	"OPEN_AI.svg": "OPEN_AI",
	"ORCA.png": "ORCA",
	"PERPLEXITY.svg": "PERPLEXITY",
	"REPLIT_CODE.png": "REPLIT_CODE_MODEL",
	"STABILITY_AI.png": "STABLITY_AI",
};

const toKnownModelSubtype = (value?: string) => {
	const normalized = normalizeEngineKey(value);
	if (!normalized) return "";
	if (normalized === "GUANACO") return "HUGGINGFACE";
	return normalized;
};

const resolveModelSubtype = (
	model: { icon?: string; modelBrand?: string },
	provider?: string,
): string => {
	const icon = model.icon;

	if (icon?.startsWith("/src/assets/img/")) {
		const fileName = icon.split("/").pop() || "";
		const subtypeFromFile = MODEL_SUBTYPE_BY_ICON_FILE_NAME[fileName] || "";
		if (subtypeFromFile) return subtypeFromFile;
	}

	const subtypeFromBrand = toKnownModelSubtype(model.modelBrand);
	if (subtypeFromBrand) return subtypeFromBrand;

	const subtypeFromProvider = provider
		? MODEL_PROVIDER_SUBTYPE_BY_NAME[provider] || ""
		: "";

	return subtypeFromProvider;
};

const isRemoteModelIcon = (icon?: string) =>
	Boolean(icon) && !icon?.startsWith("/src/assets/img/");

interface ModelEngineIconProps {
	/** The card or picked model whose logo to show. */
	model: Pick<Model, "icon" | "name"> & {
		display?: string;
		modelBrand?: string;
	};
	/** The provider, used as a last-resort subtype when the model names no icon or brand. */
	provider?: string;
	/** Alt text; defaults to the model's display name. */
	alt?: string;
	/** Classes for the logo image. */
	className?: string;
	/** Classes for the "AI" fallback when no logo resolves. */
	fallbackClassName?: string;
}

/**
 * A model's logo: its remote icon, else the engine subtype icon its icon file, brand or provider
 * resolves to, else "AI". Used as the media of model tiles and the model form header.
 */
export const ModelEngineIcon: React.FC<ModelEngineIconProps> = ({
	model,
	provider,
	alt,
	className = "size-full object-cover",
	fallbackClassName = "flex size-full select-none items-center justify-center font-semibold uppercase",
}) => {
	const label = alt || model.display || model.name;
	const remoteIcon = isRemoteModelIcon(model.icon) ? model.icon : null;
	const resolvedSubtype = remoteIcon
		? ""
		: resolveModelSubtype(model, provider);

	if (remoteIcon) {
		return <img src={remoteIcon} alt={label} className={className} />;
	}

	if (resolvedSubtype) {
		return (
			<EngineSubtypeIcon
				engineType="MODEL"
				engineSubtype={resolvedSubtype}
				alt={label}
				className={className}
			/>
		);
	}

	return <div className={fallbackClassName}>AI</div>;
};

interface ModelTileCardProps {
	/** The catalog card: its name, description, capability flags and docs link. */
	model: Model;
	/** The provider section the card sits in; its subtype is the logo's last-resort fallback. */
	provider?: string;
	/** Called when the card is picked, unless it is disabled (Coming Soon). */
	onModelSelect?: (model: Model) => void;
}

/** Opens a model's documentation in a new tab. */
const openDocs = (link: string) => {
	window.open(link, "_blank", "noopener,noreferrer");
};

/**
 * A model on the Connect to Model page, drawn as the shared import tile: the model's logo,
 * capability badges (Embedding, Reranking, Image, Audio, or Coming Soon when disabled), the description and
 * a Docs link in the footer.
 */
export const ModelTileCard = ({
	model,
	provider,
	onModelSelect,
}: ModelTileCardProps) => {
	const label = model.display || model.name;
	const badges = model.disable ? (
		<Badge variant="secondary">Coming Soon</Badge>
	) : model.embedding ||
		model.modelType === "reranking" ||
		model.image ||
		model.audio ? (
		<>
			{model.embedding && (
				<Badge
					variant="outline"
					data-testid={formatToDataTestId(
						`importPageContent-${model.name}-embeddings-tag`,
					)}
				>
					Embedding
				</Badge>
			)}
			{model.modelType === "reranking" && (
				<Badge
					variant="outline"
					data-testid={formatToDataTestId(
						`importPageContent-${model.name}-reranking-tag`,
					)}
				>
					Reranking
				</Badge>
			)}
			{model.image && (
				<Badge
					variant="outline"
					data-testid={formatToDataTestId(
						`importPageContent-${model.name}-image-tag`,
					)}
				>
					Image
				</Badge>
			)}
			{model.audio && (
				<Badge
					variant="outline"
					data-testid={formatToDataTestId(
						`importPageContent-${model.name}-audio-tag`,
					)}
				>
					Audio
				</Badge>
			)}
		</>
	) : undefined;

	return (
		<ImportTile
			title={label}
			description={model.description}
			initials={getImportInitials(provider || label)}
			media={
				<ModelEngineIcon
					model={model}
					provider={provider}
					alt={label}
				/>
			}
			badge={badges}
			footer={
				model.link && !model.disable ? (
					<Button
						type="button"
						variant="link"
						size="sm"
						className="h-auto p-0"
						onClick={() => openDocs(model.link as string)}
						aria-label={`Open documentation for ${label}`}
					>
						Docs
					</Button>
				) : undefined
			}
			onSelect={() => onModelSelect?.(model)}
			disabled={model.disable}
			testId={formatToDataTestId(
				`importPageContent-connect-to-${model.name}-img`,
			)}
		/>
	);
};
