/** Largest serialized request accepted, in bytes. The backend validator enforces the same cap. */
export const MAX_PAYLOAD_BYTES = 65_536;

/** Most protocol messages one request may carry. */
export const MAX_MESSAGES = 32;

/** Most components one surface may hold across all of its messages. */
export const MAX_COMPONENTS = 128;

/** Deepest component tree, counting the root as level one. */
export const MAX_DEPTH = 16;

/** Longest surface title, in characters. */
export const MAX_TITLE_LENGTH = 200;

/** Most items a list template may repeat over; the data behind it is checked once the messages apply. */
export const MAX_TEMPLATE_ITEMS = 200;

/** Most options a `ChoicePicker` may offer. */
export const MAX_CHOICES = 50;

/** Deepest JSON nesting the safety scan walks before refusing the payload. */
export const MAX_JSON_DEPTH = 20;

/** Component ids start with a letter or underscore and use only letters, digits and underscores. */
export const COMPONENT_ID_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,127}$/;
