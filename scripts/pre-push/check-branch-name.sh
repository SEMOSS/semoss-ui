#!/bin/sh

if ! branch=$(git symbolic-ref --quiet --short HEAD); then
	printf 'Push blocked: cannot determine the current branch. Check out a named branch before pushing; detached HEAD is not allowed.\n' >&2
	exit 1
fi

case "$branch" in
	*[[:upper:]]*)
		printf 'Push blocked: current branch "%s" must be lowercase. Rename it with git branch -m <lowercase-name> and retry.\n' "$branch" >&2
		exit 1
		;;
esac
