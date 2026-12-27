import type { ReactCatalogComponent } from "@a2ui/react";
import { basicAudioPlayer } from "./basic-audio-player";
import { basicButton } from "./basic-button";
import { basicCard } from "./basic-card";
import { basicCheckBox } from "./basic-check-box";
import { basicChoicePicker } from "./basic-choice-picker";
import { basicColumn } from "./basic-column";
import { basicDateTimeInput } from "./basic-date-time-input";
import { basicDivider } from "./basic-divider";
import { basicIcon } from "./basic-icon";
import { basicImage } from "./basic-image";
import { basicList } from "./basic-list";
import { basicModal } from "./basic-modal";
import { basicRow } from "./basic-row";
import { basicSlider } from "./basic-slider";
import { basicTabs } from "./basic-tabs";
import { basicText } from "./basic-text";
import { basicTextField } from "./basic-text-field";
import { basicVideo } from "./basic-video";

/**
 * The A2UI basic components agents may use, each drawn with `@semoss/ui`. Media loads only
 * through the media gate (`features/media`): embedded and same-site pictures at once, other
 * hosts after the reader asks.
 */
export const BASIC_CATALOG_COMPONENTS: ReactCatalogComponent[] = [
	basicText,
	basicRow,
	basicColumn,
	basicList,
	basicCard,
	basicTabs,
	basicDivider,
	basicButton,
	basicTextField,
	basicCheckBox,
	basicChoicePicker,
	basicSlider,
	basicDateTimeInput,
	basicImage,
	basicVideo,
	basicAudioPlayer,
	basicIcon,
	basicModal,
];
