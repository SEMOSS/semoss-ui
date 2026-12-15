# Collaboration routines

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Collaboration users who want a scheduled inbox brief or help drafting replies.

## Product Purpose

Let users schedule inbox reviews, read reports in Routines and review unsent replies in Outlook.

## Capabilities and Constraints

- Routines is a new navigation destination above Work in Collaboration.
- The system routines are Inbox daily brief agent and Executive Email Assistant. Users can also create or share custom routines.
- Each system routine has its own opt-in, schedule and run history. The daily brief lets users choose an email lookback period of 1 hour to 30 days (default 1 day).
- Executive Email Assistant reviews the last 24 hours of Outlook mail, checks Sent Items and drafts replies in the user's style. It saves replies with the original thread in Outlook Drafts and never sends email.
- Briefs apply Brain exclusions and review reply candidates received within the selected period before each run, regardless of the last successful brief.
- Execution uses the SEMOSS scheduler and agent run infrastructure.
- The user confirmed that completed briefs belong in Routines.
- Existing collaboration shells, components, and design tokens remain the implementation authority.
