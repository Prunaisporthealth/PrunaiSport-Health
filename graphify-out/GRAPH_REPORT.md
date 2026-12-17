# Graph Report - prunai-web  (2026-12-17)

## Corpus Check
- Corpus is ~49,602 words - fits in a single context window. You may not need a graph.

## Summary
- 245 nodes · 258 edges · 39 communities (20 shown, 19 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 13 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Story Screenshot Automation
- Application Dependencies
- Package Configuration
- Code Review Quality Criteria
- Deployment Workflow Jobs
- Deployment Workflow Triggers
- UI Design Guidance
- Snapshot Automation Script
- Ember Dashboard Overview
- Beacon Product Identity
- Meadow Website Concept
- Ember Invoicing Dashboard
- Lint Rules Configuration
- OpenAI Agent Interface
- Application HTML Entry
- Favicon Brand Design
- Hero Landing Artwork
- Vite Logo Design
- Dashboard Overview Metrics
- Dashboard Revenue Metrics
- Dashboard Navigation Variants
- Accessible Frontend Engineering
- Behavior-Preserving Simplification
- React Logo Artwork
- Change Validation Guidance
- Performance Caching Guidance
- Bluesky Social Icon
- Discord Social Icon
- Documentation Icon
- GitHub Social Icon
- Social Link Symbols
- X Social Icon
- Oxlint Project Configuration
- React Compiler Configuration
- React Vite Starter

## God Nodes (most connected - your core abstractions)
1. `App()` - 17 edges
2. `Multi-axis Code Review` - 9 edges
3. `Security and Hardening` - 8 edges
4. `Nine-pass UI Redesign` - 8 edges
5. `Ember Dashboard Overview` - 7 edges
6. `deploy` - 5 edges
7. `scripts` - 5 edges
8. `interface` - 4 edges
9. `server` - 4 edges
10. `permissions` - 4 edges

## Surprising Connections (you probably didn't know these)
- `Multi-axis Code Review` --references--> `Non-interactive CLI Support Criteria`  [EXTRACTED]
  .agents/skills/code-review-and-quality/SKILL.md → .agents/skills/code-review-and-quality/references/shared/agent-first-clis.md
- `Multi-axis Code Review` --references--> `Threat Modeling and STRIDE`  [EXTRACTED]
  .agents/skills/code-review-and-quality/SKILL.md → .agents/skills/code-review-and-quality/references/shared/security-checklist.md
- `Security Review` --references--> `Security and Hardening`  [EXTRACTED]
  .agents/skills/code-review-and-quality/SKILL.md → .agents/skills/security-and-hardening/SKILL.md
- `Security Hardening Checklist` --conceptually_related_to--> `Dependency Install-Script Gate`  [INFERRED]
  .agents/skills/security-and-hardening/references/shared/security-checklist.md → .agents/skills/code-review-and-quality/references/shared/security-checklist.md
- `Destructive Path Protection` --conceptually_related_to--> `Trust-boundary Threat Model`  [INFERRED]
  .agents/skills/security-and-hardening/references/hardening-patterns.md → .agents/skills/security-and-hardening/SKILL.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Five-axis Code Review** — agents_skills_code_review_and_quality_skill_correctness, agents_skills_code_review_and_quality_skill_readability_simplicity, agents_skills_code_review_and_quality_skill_architecture_review, agents_skills_code_review_and_quality_skill_security_review, agents_skills_code_review_and_quality_skill_performance_review [EXTRACTED 1.00]
- **Threat Modeling Workflow** — agents_skills_code_review_and_quality_references_shared_security_checklist_threat_modeling, agents_skills_security_and_hardening_skill_trust_boundary_threat_model, agents_skills_security_and_hardening_skill_input_validation_and_output_encoding [EXTRACTED 1.00]
- **Unslop UI Redesign Passes** — agents_skills_unslop_skill_product_specific_ui_direction, agents_skills_unslop_skill_nine_pass_ui_redesign, agents_skills_unslop_references_signs_ui_slop_indicators, agents_skills_unslop_references_tokens_ui_design_tokens, agents_skills_unslop_references_visuals_product_visual_selection [EXTRACTED 1.00]
- **Beacon Incident Response Pattern** — agents_skills_unslop_references_refs_beacon_engraving_beacon, agents_skills_unslop_references_refs_beacon_engraving_incident_detection, agents_skills_unslop_references_refs_beacon_engraving_service_monitoring, agents_skills_unslop_references_refs_beacon_engraving_lighthouse_metaphor [INFERRED 0.85]
- **Quiet Digital Reading Landing Page** — _agents_skills_unslop_references_refs_meadow_3d_meadow_brand, _agents_skills_unslop_references_refs_meadow_3d_hero_headline, _agents_skills_unslop_references_refs_meadow_3d_quiet_reading, _agents_skills_unslop_references_refs_meadow_3d_pastoral_3d_hero [INFERRED 0.85]
- **Responsive Revenue Monitoring Dashboard** — _agents_skills_unslop_references_refs_story_dashboard_frames_dashboard_overview, _agents_skills_unslop_references_refs_story_dashboard_frames_paid_this_month, _agents_skills_unslop_references_refs_story_dashboard_frames_overdue, _agents_skills_unslop_references_refs_story_dashboard_frames_revenue_chart, _agents_skills_unslop_references_refs_story_dashboard_frames_responsive_variants [EXTRACTED 1.00]
- **Ember Financial Overview** — _agents_skills_unslop_references_refs_unslop_dashboard_after_paid_this_month, _agents_skills_unslop_references_refs_unslop_dashboard_after_revenue, _agents_skills_unslop_references_refs_unslop_dashboard_after_overdue, _agents_skills_unslop_references_refs_unslop_dashboard_after_revenue_chart [INFERRED 0.85]
- **Ember Invoice Collection Workflow** — _agents_skills_unslop_references_refs_unslop_hero_after_ember, _agents_skills_unslop_references_refs_unslop_hero_after_invoices_that_chase_themselves, _agents_skills_unslop_references_refs_unslop_hero_after_invoice_lifecycle, _agents_skills_unslop_references_refs_unslop_hero_after_revenue_dashboard [INFERRED 0.85]
- **Social Branding Icons** — public_icons_bluesky_icon, public_icons_discord_icon, public_icons_github_icon, public_icons_x_icon [INFERRED 0.75]
- **Composed Isometric Visual** — src_assets_hero_dark_navy_background, src_assets_hero_layered_isometric_platform, src_assets_hero_purple_lower_accent [EXTRACTED 1.00]

## Communities (39 total, 19 thin omitted)

### Community 0 - "Story Screenshot Automation"
Cohesion: 0.07
Nodes (25): args, chrome, file, frame, frames, [frameX, frameY, frameWidth], html, [input, out] (+17 more)

### Community 1 - "Application Dependencies"
Cohesion: 0.12
Nodes (25): dependencies, lucide-react@^1.89.0, react@^19.3.1, react-dom@^19.3.1, lucide-react, react, react-dom, addDays() (+17 more)

### Community 2 - "Package Configuration"
Cohesion: 0.12
Nodes (20): devDependencies, oxlint@^1.94.0, @types/react@^19.3.0, @types/react-dom@^19.3.0, vite@^8.4.0, @vitejs/plugin-react@^6.3.0, name, private (+12 more)

### Community 3 - "Code Review Quality Criteria"
Cohesion: 0.11
Nodes (19): Non-interactive CLI Support Criteria, Core Web Vitals, Dependency Install-Script Gate, Threat Modeling and STRIDE, Architecture Review, Correctness Review, Finding Severity Labels, Performance Review (+11 more)

### Community 4 - "Deployment Workflow Jobs"
Cohesion: 0.12
Nodes (18): runs-on, steps, environment, needs, runs-on, steps, name, url (+10 more)

### Community 5 - "Deployment Workflow Triggers"
Cohesion: 0.15
Nodes (12): concurrency, cancel-in-progress, group, name, on, push, workflow_dispatch, permissions (+4 more)

### Community 6 - "UI Design Guidance"
Cohesion: 0.28
Nodes (8): CJK Interface Rules, Code-rendered Visual Effects, Visual Reference Library, Right-to-left Interface Rules, UI Slop Indicators, UI Design Tokens, Product Visual Selection, Nine-pass UI Redesign

### Community 7 - "Snapshot Automation Script"
Cohesion: 0.22
Nodes (4): args, chrome, onDisk, positionals

### Community 8 - "Ember Dashboard Overview"
Cohesion: 0.32
Nodes (8): Plan Usage Breakdown, October 2026, Overdue Invoices: 07, Ember Dashboard Overview, Paid This Month: $48,210, Revenue: $124,860, August-January Revenue Area Chart, Dark Sidebar Navigation

### Community 9 - "Beacon Product Identity"
Cohesion: 0.29
Nodes (6): Beacon, Book a Demo Call to Action, Incident Detection, Product Site Navigation, Service Monitoring, Start Watching Call to Action

### Community 10 - "Meadow Website Concept"
Cohesion: 0.29
Nodes (5): Footer Legal and Social Links, Meadow, Pastoral 3D Hero Landscape, Save Reading for Quiet Hours, Website Navigation

### Community 11 - "Ember Invoicing Dashboard"
Cohesion: 0.33
Nodes (6): Ember, Invoices That Chase Themselves, Outstanding Invoices, Overdue Invoices, Paid Invoices, Revenue Dashboard

### Community 12 - "Lint Rules Configuration"
Cohesion: 0.33
Nodes (5): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema

### Community 13 - "OpenAI Agent Interface"
Cohesion: 0.40
Nodes (4): interface, default_prompt, display_name, short_description

### Community 14 - "Application HTML Entry"
Cohesion: 0.50
Nodes (4): HTML App Entry, React Root Element, Tailwind CSS CDN Script, Vite React Module Entry

### Community 15 - "Favicon Brand Design"
Cohesion: 0.50
Nodes (4): Cyan Accent, Glossy Abstract Texture, Lightning Bolt Mark, Purple Brand Palette

### Community 16 - "Hero Landing Artwork"
Cohesion: 0.50
Nodes (4): Dark Navy Background, Hero Image, Layered Isometric Platform, Purple Lower Accent

### Community 17 - "Vite Logo Design"
Cohesion: 0.50
Nodes (4): Adaptive Parentheses, Masked Gradient Effect, Purple and Cyan Color Palette, Vite Logo

### Community 19 - "Dashboard Revenue Metrics"
Cohesion: 0.67
Nodes (3): Paid This Month Metric, Weekly Revenue Bar Chart, Monthly Revenue Trend Line

### Community 21 - "Accessible Frontend Engineering"
Cohesion: 0.67
Nodes (3): WCAG Accessibility Checklist, Accessible Frontend UI Engineering, Composition-first Components

## Knowledge Gaps
- **60 isolated node(s):** `Change Validation`, `React and Vite Starter`, `React Compiler`, `Oxlint Configuration`, `Tailwind CSS CDN Script` (+55 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 144 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Application Dependencies` to `Package Configuration`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **What connects `Change Validation`, `React and Vite Starter`, `React Compiler` to the rest of the system?**
  _60 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Story Screenshot Automation` be split into smaller, more focused modules?**
  _Cohesion score 0.06606606606606606 - nodes in this community are weakly interconnected._
- **Why does `jobs` connect `Deployment Workflow Jobs` to `Deployment Workflow Triggers`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **Should `Application Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.12433862433862433 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `Application Dependencies` to `Package Configuration`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._
- **Should `Package Configuration` be split into smaller, more focused modules?**
  _Cohesion score 0.11688311688311688 - nodes in this community are weakly interconnected._