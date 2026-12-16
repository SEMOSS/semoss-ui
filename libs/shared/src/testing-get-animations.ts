// jsdom has no `Element.getAnimations`, which Base UI's scroll area calls on a timer.
if (typeof Element !== "undefined" && !Element.prototype.getAnimations) {
	Element.prototype.getAnimations = () => [];
}
