import type { z } from 'zod';
import type { StageId } from '../schemas/state.js';
import type { StructuredGenerateParams, StructuredLLMProvider } from './types.js';

export interface MockProviderOptions {
  /**
   * Optional stage where the first critique pass emits a simulated blocker
   * so tests can verify the bounded auto-revision loop.
   */
  simulateInitialBlockerStage?: StageId;
}

function extractSignalIds(prompt: string): string[] {
  const matches = prompt.match(/SIG-\d{3,}/g);
  if (!matches || matches.length === 0) {
    return ['SIG-001', 'SIG-002', 'SIG-003'];
  }
  return Array.from(new Set(matches)).sort();
}

function extractHumanFeedback(prompt: string): string | undefined {
  const match = prompt.match(/HUMAN FEEDBACK TO INCORPORATE:\n([\s\S]+?)(?:\n\n|$)/);
  return match?.[1]?.trim();
}

export function createMockProvider(options: MockProviderOptions = {}): StructuredLLMProvider {
  const critiqueCounts = new Map<string, number>();

  return {
    name: 'mock',
    model: 'specforge-demo-v1',
    async generateStructured<TSchema extends z.ZodTypeAny>(
      params: StructuredGenerateParams<TSchema>,
    ): Promise<z.infer<TSchema>> {
      const feedback = extractHumanFeedback(params.prompt);
      const feedbackSuffix = feedback ? ` (Updated per PM feedback: ${feedback})` : '';

      let raw: unknown;

      switch (params.schemaName) {
        case 'DiscoveryOutput': {
          const signalIds = extractSignalIds(params.prompt);
          const pick = (indices: number[]) => {
            const chosen = indices
              .map((i) => signalIds[i % signalIds.length])
              .filter((id): id is string => Boolean(id));
            return Array.from(new Set(chosen));
          };

          raw = {
            productContextSummary:
              'Distributed software teams lose 2–3 hours daily to fragmented chat notifications, unscheduled status pings, and calendar Tetris. Existing tools either block everything blindly (missing real emergencies) or require manual status juggling across Slack, Calendar, and Linear.' +
              feedbackSuffix,
            primaryPersonas: [
              {
                name: 'Maya Chen',
                role: 'Senior Full-Stack Engineer',
                primaryGoal: 'Protect uninterrupted 2-hour deep-work blocks to ship complex features.',
                topFrustration:
                  'Constant Slack "quick question" pings shatter focus, and snoozing Slack makes teammates worry she is ignoring incidents.',
              },
              {
                name: 'Devon Patel',
                role: 'Engineering Manager',
                primaryGoal: 'Know team availability and unblock urgent issues without micromanaging.',
                topFrustration:
                  'No clear visibility into who is in deep focus vs. available, and calendar blocks look identical to meetings.',
              },
            ],
            insights: [
              {
                id: 'INS-001',
                title: 'Interruptions destroy deep-work blocks despite manual DND',
                problemStatement:
                  'Engineers attempt to mute Slack manually, but forget to toggle it back or get interrupted via DMs and meetings because calendars and chat are out of sync.',
                jobToBeDone:
                  'When I start a complex coding task, I want my calendar and chat presence to automatically shield my focus window so I can stay in flow without manual housekeeping.',
                persona: 'Maya Chen',
                severity: 'critical',
                frequency: 'widespread',
                evidenceQuotes: [
                  'I block 2 hours on Google Calendar every morning, yet Slack still pings me 9 times before 11am.',
                  'It takes me 25 minutes to reload mental context after a single "got a sec?" DM.',
                ],
                signalIds: pick([0, 1, 2]),
                confidence: 0.94,
              },
              {
                id: 'INS-002',
                title: 'Fear of missing real production emergencies prevents DND adoption',
                problemStatement:
                  'Engineers hesitate to turn on strict Do Not Disturb because P0 outages or blocking deploy questions can get buried alongside low-priority chatter.',
                jobToBeDone:
                  'When I am in deep focus, I want only genuinely urgent messages (e.g., P0 alerts or explicit break-glass pings) to reach me while everything else queues cleanly for later.',
                persona: 'Maya Chen',
                severity: 'high',
                frequency: 'widespread',
                evidenceQuotes: [
                  'I stopped using Slack DND after I missed a production rollback ping from on-call.',
                  'If someone really needs me for an outage, let them break through—otherwise batch it until my focus block ends.',
                ],
                signalIds: pick([1, 3, 4]),
                confidence: 0.91,
              },
              {
                id: 'INS-003',
                title: 'Managers lack ethical visibility into team focus health',
                problemStatement:
                  'Engineering managers want to reduce meeting fragmentation and see team-level focus capacity without surveillance-style activity tracking.',
                jobToBeDone:
                  'When planning sprints and team rituals, I want aggregated team focus metrics and shared overlap hours so I can protect maker schedules without spying on individuals.',
                persona: 'Devon Patel',
                severity: 'high',
                frequency: 'recurring',
                evidenceQuotes: [
                  'I never want keystroke tracking—just show me that our team only averages 1.4 uninterrupted hours a day because meetings are scattered.',
                  'Finding a single 30-minute overlap window without breaking someone’s focus block takes forever.',
                ],
                signalIds: pick([2, 5, 6]),
                confidence: 0.87,
              },
            ],
            researchGaps: [
              'Validate willingness to pay per seat for teams under 15 engineers vs. 50+ seat orgs.',
              'Confirm Microsoft Teams demand versus Slack-first MVP launch.',
            ],
          };
          break;
        }

        case 'RequirementsOutput': {
          raw = {
            scopeSummary:
              'MVP focuses on automated Calendar-to-Slack Focus Shielding, intelligent Urgent Break-Glass routing with post-focus digest summaries, and privacy-first Team Focus Analytics for Slack + Google Calendar teams.' +
              feedbackSuffix,
            explicitNonGoals: [
              'No employee surveillance, screen capture, keystroke logging, or individual productivity scoring.',
              'No Microsoft Teams or Outlook integration in MVP v1 (planned for v2).',
              'No native chat replacement—FocusFlow integrates with existing Slack workspaces.',
            ],
            requirements: [
              {
                id: 'REQ-001',
                title: 'Automated Calendar-Synced Focus Shield',
                description:
                  'Automatically detect or schedule focus blocks on Google Calendar, set Slack status + DND snooze, and restore normal presence when the block ends.',
                type: 'functional',
                priority: 'must-have',
                rice: { reach: 9, impact: 9, confidence: 0.95, effort: 4, score: 19.2 },
                solutionOptions: [
                  {
                    title: 'Two-way Google Calendar webhook + Slack presence sync',
                    summary: 'Listen to Calendar push notifications and automatically toggle Slack status/DND within 15 seconds.',
                    pros: ['Zero manual friction', 'Works with existing calendar habits'],
                    cons: ['Requires OAuth token lifecycle management'],
                    selected: true,
                  },
                  {
                    title: 'Manual desktop menu-bar timer',
                    summary: 'Require engineers to click start/stop in a desktop app.',
                    pros: ['Simpler initial build'],
                    cons: ['Users forget to toggle it, failing core insight INS-001'],
                    selected: false,
                  },
                ],
                acceptanceCriteria: [
                  {
                    given: 'A user has connected Google Calendar and Slack and has a FocusFlow block starting at 09:00',
                    when: 'The clock reaches 09:00',
                    then: 'Slack DND is activated and Slack status updates to "In Focus until 11:00" within 15 seconds',
                  },
                  {
                    given: 'An active focus block ends early because the user deletes or shortens the calendar event',
                    when: 'The calendar webhook fires',
                    then: 'Slack DND is lifted and status resets within 15 seconds',
                  },
                ],
                insightIds: ['INS-001'],
              },
              {
                id: 'REQ-002',
                title: 'Break-Glass Urgent Override & Post-Focus Digest',
                description:
                  'Hold non-urgent @mentions/DMs during a focus session into a clean digest delivered at session end, while letting senders trigger an explicit "Urgent Override" for P0/blocking issues.',
                type: 'functional',
                priority: 'must-have',
                rice: { reach: 9, impact: 9, confidence: 0.9, effort: 5, score: 14.6 },
                solutionOptions: [
                  {
                    title: 'Slack bot auto-reply with explicit Break-Glass button + queued digest',
                    summary: 'Auto-respond ephemerally to senders with the user’s return time and a "Notify Anyway (Urgent)" button; deliver a summary digest when focus ends.',
                    pros: ['Eliminates fear of missing emergencies', 'Creates social accountability against false urgency'],
                    cons: ['Requires careful Slack rate-limit and event deduplication handling'],
                    selected: true,
                  },
                  {
                    title: 'LLM-only urgency classifier without sender confirmation',
                    summary: 'Use an LLM to silently decide which DMs break through.',
                    pros: ['No sender interaction needed'],
                    cons: ['False negatives on outages erode trust immediately'],
                    selected: false,
                  },
                ],
                acceptanceCriteria: [
                  {
                    given: 'A teammate sends a DM while the recipient is in a FocusFlow block',
                    when: 'The message arrives in Slack',
                    then: 'The sender receives an ephemeral notice showing return time and an "Urgent: Break Through" button, and the message is queued for the recipient’s digest',
                  },
                  {
                    given: 'The sender clicks "Urgent: Break Through"',
                    when: 'The override action is confirmed',
                    then: 'FocusFlow immediately sends a high-priority notification to the recipient and logs the override event',
                  },
                ],
                insightIds: ['INS-002'],
              },
              {
                id: 'REQ-003',
                title: 'Privacy-First Team Focus Health & Overlap Dashboard',
                description:
                  'Provide managers with anonymized, team-aggregated metrics (average uninterrupted focus hours, meeting fragmentation score, break-glass rate) and shared team overlap windows—enforcing a minimum k-anonymity threshold of 5 members.',
                type: 'functional',
                priority: 'should-have',
                rice: { reach: 7, impact: 8, confidence: 0.85, effort: 4, score: 11.9 },
                solutionOptions: [
                  {
                    title: 'Aggregated team rollup with k>=5 anonymity guardrail',
                    summary: 'Compute daily rollups per team without exposing individual activity logs.',
                    pros: ['Builds engineer trust', 'Gives managers actionable ritual data'],
                    cons: ['Teams smaller than 5 see only personal stats'],
                    selected: true,
                  },
                ],
                acceptanceCriteria: [
                  {
                    given: 'A team has 5 or more active members',
                    when: 'An Engineering Manager opens the Team Health Dashboard',
                    then: 'Aggregated weekly focus hours, fragmentation index, and top overlap windows render with zero individual drill-down',
                  },
                  {
                    given: 'A team has fewer than 5 active members',
                    when: 'An Engineering Manager opens the Team Health Dashboard',
                    then: 'Team-level metrics are hidden with a clear privacy explanation',
                  },
                ],
                insightIds: ['INS-003'],
              },
              {
                id: 'REQ-004',
                title: 'Sync Latency, Token Security, and Privacy Compliance',
                description:
                  'Focus sync transitions must complete within 15 seconds p95; OAuth tokens must be encrypted at rest (AES-256-GCM); message contents for digests must never be retained longer than 24 hours.',
                type: 'non-functional',
                priority: 'must-have',
                rice: { reach: 10, impact: 8, confidence: 0.95, effort: 3, score: 25.3 },
                solutionOptions: [
                  {
                    title: 'Envelope encryption + ephemeral TTL digest store',
                    summary: 'Encrypt OAuth tokens with KMS-managed keys and expire digest message metadata automatically via TTL.',
                    pros: ['Enterprise-ready security posture from day one', 'Minimal PII footprint'],
                    cons: ['Requires background TTL purge job'],
                    selected: true,
                  },
                  {
                    title: 'Database-level transparent encryption + 30-day message log',
                    summary: 'Rely only on disk encryption and keep full Slack messages for 30 days.',
                    pros: ['Slightly less application code'],
                    cons: ['Violates enterprise PII minimization and 24h retention ceiling'],
                    selected: false,
                  },
                ],
                acceptanceCriteria: [
                  {
                    given: 'A user completes Google and Slack OAuth',
                    when: 'Tokens are stored in the database',
                    then: 'Tokens are encrypted using AES-256-GCM and never written to plaintext logs',
                  },
                  {
                    given: 'A focus digest has been delivered',
                    when: '24 hours have elapsed',
                    then: 'Associated message snippet records are permanently purged from storage',
                  },
                ],
                insightIds: ['INS-001', 'INS-002', 'INS-003'],
              },
            ],
          };
          break;
        }

        case 'GrillTreeOutput': {
          raw = {
            playbook: 'b2b-saas',
            playbookReason:
              'Detected team/SaaS workflow signals (Slack + Google Calendar + Manager Dashboard); routing to B2B SaaS Grill-Stack playbook.',
            decisions: [
              {
                id: 'DEC-001',
                branch: 'premise',
                principle: 'Attack the Premise & Subtract Scope',
                question:
                  'Can MVP skip building a custom desktop app and operate 100% through Google Calendar + Slack integrations plus a lightweight web settings/analytics app?',
                rationale:
                  'Shipping a cross-platform desktop client doubles engineering effort and duplicates calendar/Slack habits.',
                recommendedOption:
                  'Yes — zero desktop app in v1; sync purely via Google Calendar webhooks, Slack Events/Bot, and web dashboard.',
                alternativeOption:
                  'Build a macOS/Windows menu-bar app for manual focus timers in v1.',
                dependsOn: [],
                status: 'open',
                linkedReqIds: ['REQ-001'],
              },
              {
                id: 'DEC-002',
                branch: 'scope',
                principle: 'Decision-Tree Frontier · Scope Cutoff',
                question:
                  'Should FocusFlow auto-book weekly focus blocks on user calendars immediately on signup, or start by shielding user-tagged FocusFlow blocks with an opt-in auto-scheduler?',
                rationale:
                  'Modifying calendars without explicit consent causes immediate churn during pilot onboarding.',
                recommendedOption:
                  'Opt-in first: shield tagged/FocusFlow blocks automatically and offer 1-click weekly auto-scheduling during onboarding.',
                alternativeOption:
                  'Auto-book 2-hour morning blocks on every connected calendar immediately.',
                dependsOn: [],
                status: 'open',
                linkedReqIds: ['REQ-001'],
              },
              {
                id: 'DEC-003',
                branch: 'edge-cases',
                principle: 'grill-me · Conflict Precedence',
                question:
                  'When a newly accepted Google Calendar meeting overlaps an active FocusFlow block, which event wins?',
                rationale:
                  'Unresolved calendar overlap rules cause engineers to miss live meetings or lose focus shields silently.',
                recommendedOption:
                  'Accepted meetings always win — automatically pause Slack DND for the overlap window and resume afterward if >= 30m remains.',
                alternativeOption:
                  'Keep the focus block locked and auto-decline conflicting meeting invites.',
                dependsOn: ['DEC-001', 'DEC-002'],
                status: 'open',
                linkedReqIds: ['REQ-001'],
              },
              {
                id: 'DEC-004',
                branch: 'edge-cases',
                principle: 'grill-me · Manual Override & Abuse Bounds',
                question:
                  'If an engineer manually clears Slack DND mid-focus block, should FocusFlow re-assert DND—and how do we prevent teammates from abusing the Break-Glass button?',
                rationale:
                  'Fighting user intent breaks trust; unrestricted Break-Glass turns every ping into "urgent".',
                recommendedOption:
                  'Respect manual Slack status changes (end focus session cleanly) and cap Break-Glass at 3 overrides/sender/day with 1-click recipient urgency feedback.',
                alternativeOption:
                  'Re-enforce DND every 5 minutes and allow unlimited Break-Glass clicks.',
                dependsOn: ['DEC-001', 'DEC-002'],
                status: 'open',
                linkedReqIds: ['REQ-001', 'REQ-002'],
              },
              {
                id: 'DEC-005',
                branch: 'verification',
                principle: 'pstack · Prove It Works (Empirical SLA)',
                question:
                  'What exact empirical latency, retention, and privacy checks must pass in CI/staging before v1 ships?',
                rationale:
                  'Replaces vague "fast and private" claims with automated, falsifiable pass/fail acceptance checks.',
                recommendedOption:
                  'Calendar-to-Slack sync < 15s p95; AES-256-GCM token encryption round-trip test; automated 24h TTL digest purge verification; API test asserting Team Health returns privacyLocked=true when active members < 5.',
                alternativeOption:
                  'Manual QA sign-off without automated SLA or k-anonymity assertions.',
                dependsOn: ['DEC-003', 'DEC-004'],
                status: 'open',
                linkedReqIds: ['REQ-003', 'REQ-004'],
              },
            ],
          };
          break;
        }

        case 'ClarifyingQuestionsOutput': {
          const isSdd = params.prompt.includes('STAGE: SDD');
          raw = {
            questions: isSdd
              ? [
                  {
                    id: 'Q-01',
                    question: 'Should FocusFlow MVP target a single-region cloud deployment (e.g., AWS/Fly.io us-east) or multi-region active-active?',
                    rationale: 'Multi-region adds significant operational complexity for an MVP.',
                    defaultAssumption: 'Single-region deployment with automated daily backups and multi-AZ Postgres.',
                    relatedIds: ['REQ-004'],
                  },
                  {
                    id: 'Q-02',
                    question: 'Do we want to persist full Slack message bodies for digests, or only permalink + sender + short preview?',
                    rationale: 'Storing only metadata + permalink drastically reduces security and compliance risk.',
                    defaultAssumption: 'Store sender ID, channel/DM permalink, timestamp, and truncated 140-char preview with 24h TTL.',
                    relatedIds: ['REQ-002', 'REQ-004'],
                  },
                ]
              : [
                  {
                    id: 'Q-01',
                    question: 'Should FocusFlow auto-create focus blocks on calendars by default, or start in opt-in "protect existing focus blocks" mode?',
                    rationale: 'Auto-booking calendars without explicit setup can surprise new users.',
                    defaultAssumption: 'Start by protecting tagged/FocusFlow blocks and offer one-click weekly auto-scheduling during onboarding.',
                    relatedIds: ['REQ-001'],
                  },
                  {
                    id: 'Q-02',
                    question: 'What is the target free vs. paid boundary for MVP?',
                    rationale: 'Determines whether Team Focus Health Dashboard requires org billing/roles in v1.',
                    defaultAssumption: 'Free for individual focus sync; Team Dashboard gated behind Team plan (5+ seats).',
                    relatedIds: ['REQ-003'],
                  },
                ],
          };
          break;
        }

        case 'ProductRequirementsDoc': {
          raw = {
            productName: 'FocusFlow',
            tagline: 'Automated deep-work protection with safe urgent break-glass for remote engineering teams.',
            executiveSummary:
              'FocusFlow eliminates the daily productivity tax of fragmented Slack pings and calendar conflicts. By syncing Google Calendar focus blocks directly to Slack presence with an explicit "Urgent Break-Glass" safety valve and privacy-first team analytics, FocusFlow helps engineers reclaim uninterrupted maker time without risking missed production incidents.' +
              feedbackSuffix,
            problemStatement:
              'Remote engineers lose 2–3 hours/day to context switching because calendar blocks do not silence chat, manual DND is error-prone and unsafe during outages, and managers lack ethical visibility into meeting fragmentation.',
            targetPersonas: [
              {
                name: 'Maya Chen (Senior Engineer)',
                description: 'Full-stack IC shipping complex features in a distributed team.',
                painPoints: [
                  'Unscheduled Slack pings interrupt 2-hour coding blocks',
                  'Fear of missing P0 production alerts blocks DND adoption',
                ],
              },
              {
                name: 'Devon Patel (Engineering Manager)',
                description: 'Manages 8–15 engineers across multiple time zones.',
                painPoints: [
                  'Meetings fragment the team’s workday',
                  'Wants team focus visibility without surveillance tools',
                ],
              },
            ],
            goals: [
              'Increase weekly uninterrupted 90+ minute focus blocks per active engineer by 35% within 30 days.',
              'Ensure 100% of explicit Urgent Break-Glass pings reach recipients within 10 seconds.',
              'Achieve 70% weekly retention among teams that connect both Google Calendar and Slack.',
            ],
            nonGoals: [
              'Employee monitoring, screen recording, or individual productivity scoring.',
              'Microsoft Teams / Outlook integrations in v1.',
              'Replacing Slack or Google Calendar as primary communication tools.',
            ],
            successMetrics: [
              {
                name: 'Protected Deep-Work Hours / Engineer / Week',
                type: 'north-star',
                target: '>= 12 hours/week within 30 days of onboarding',
                measurementMethod: 'Completed focus sessions >= 60 minutes without cancellation',
              },
              {
                name: 'Break-Glass False-Positive Rate',
                type: 'guardrail',
                target: '< 10% of overrides marked non-urgent by recipient',
                measurementMethod: 'One-click post-override feedback prompt in Slack',
              },
              {
                name: 'Calendar-to-Slack Sync Latency (p95)',
                type: 'guardrail',
                target: '< 15 seconds',
                measurementMethod: 'End-to-end timestamp delta from webhook receipt to Slack API 200 OK',
              },
            ],
            userFlows: [
              {
                name: 'Automated Focus Shield & Break-Glass Flow',
                actor: 'Maya Chen & Teammate',
                description: 'Focus block triggers Slack DND; incoming DM queues into digest unless sender invokes Urgent Break-Glass.',
                mermaidDiagram: [
                  'flowchart LR',
                  '  A["Calendar Focus Block Starts"] --> B["FocusFlow Sync Worker"]',
                  '  B --> C["Set Slack Status + DND"]',
                  '  D["Teammate Sends DM"] --> E{"Urgent Break-Glass?"}',
                  '  E -->|No| F["Queue in Post-Focus Digest"]',
                  '  E -->|Yes| G["Immediate Priority Ping"]',
                  '  F --> H["Block Ends -> Deliver Digest"]',
                ].join('\n'),
                requirementIds: ['REQ-001', 'REQ-002'],
              },
              {
                name: 'Privacy-First Team Health Review',
                actor: 'Devon Patel (EM)',
                description: 'Manager inspects aggregated team focus capacity and shared overlap windows.',
                mermaidDiagram: [
                  'flowchart LR',
                  '  A["Open Team Dashboard"] --> B{"Active Members >= 5?"}',
                  '  B -->|Yes| C["Render Aggregated Metrics & Overlap Windows"]',
                  '  B -->|No| D["Show Privacy Threshold Notice"]',
                ].join('\n'),
                requirementIds: ['REQ-003'],
              },
            ],
            functionalScope: [
              {
                requirementId: 'REQ-001',
                userStory:
                  'As a Senior Engineer, I want my Google Calendar focus blocks to automatically activate and deactivate Slack DND and status so I stay in deep work without manual toggling.',
                uxNotes:
                  'Show a 5-minute gentle countdown toast before focus begins with a one-click "Snooze 15m" option.',
                edgeCases: [
                  'Overlapping calendar events (meeting takes precedence over auto-focus block)',
                  'Revoked Google or Slack OAuth token triggers graceful reconnect banner',
                  'User manually clears Slack status mid-block (respect manual override without fighting the user)',
                ],
              },
              {
                requirementId: 'REQ-002',
                userStory:
                  'As a Senior Engineer, I want non-urgent Slack DMs batched into a post-focus digest while allowing teammates to explicitly break through for true emergencies.',
                uxNotes:
                  'Ephemeral bot message to sender must feel polite, not robotic, and clearly display recipient return time in the sender’s local timezone.',
                edgeCases: [
                  'Multiple messages from the same sender during one block collapse into a single grouped digest entry',
                  'Bot messages and automated CI webhooks do not trigger auto-reply loops',
                  'User receives zero messages during block -> suppress empty digest noise',
                ],
              },
              {
                requirementId: 'REQ-003',
                userStory:
                  'As an Engineering Manager, I want an anonymized team focus health dashboard and recommended meeting overlap windows so I can optimize team rituals without spying on individuals.',
                uxNotes:
                  'Explicitly display a "Privacy Protected: Aggregated across N members" badge on every chart.',
                edgeCases: [
                  'Team drops from 5 to 4 active members -> automatically lock team view until threshold is restored',
                  'Distributed team spanning > 8 hours of timezone difference -> surface top 2 regional overlap clusters',
                ],
              },
            ],
            nonFunctionalRequirements: [
              {
                requirementId: 'REQ-004',
                category: 'Security, Latency & Data Retention',
                specification:
                  'p95 sync latency < 15s; AES-256-GCM encryption for all OAuth tokens; strict 24-hour TTL purge on queued digest metadata.',
              },
            ],
            releasePlan: [
              {
                phase: 'Milestone 1 — Core Focus Shield (Weeks 1–3)',
                goal: 'Deliver reliable Google Calendar <-> Slack sync with secure OAuth token storage.',
                requirementIds: ['REQ-001', 'REQ-004'],
              },
              {
                phase: 'Milestone 2 — Break-Glass & Digest (Weeks 4–5)',
                goal: 'Launch urgent override flow and post-focus Slack digest delivery.',
                requirementIds: ['REQ-002', 'REQ-004'],
              },
              {
                phase: 'Milestone 3 — Team Focus Health (Weeks 6–7)',
                goal: 'Ship privacy-preserving team analytics and overlap window finder.',
                requirementIds: ['REQ-003'],
              },
            ],
            answeredQuestions: [
              {
                questionId: 'Q-01',
                question: 'Should FocusFlow auto-create focus blocks on calendars by default, or start in opt-in mode?',
                answer: 'Start by protecting tagged/FocusFlow blocks and offer one-click weekly auto-scheduling during onboarding.',
              },
              {
                questionId: 'Q-02',
                question: 'What is the target free vs. paid boundary for MVP?',
                answer: 'Free for individual focus sync; Team Dashboard gated behind Team plan (5+ seats).',
              },
            ],
            risksAndAssumptions: [
              {
                type: 'risk',
                statement: 'Slack API rate limits could delay status updates during top-of-the-hour focus spikes.',
                mitigation: 'Use a jittered queue with per-workspace token-bucket rate limiting and exponential backoff.',
              },
              {
                type: 'assumption',
                statement: 'Engineers keep their Google Calendar reasonably up to date.',
                mitigation: 'Provide a one-click Slack `/focus 90m` slash command as an instant fallback.',
              },
            ],
          };
          break;
        }

        case 'SoftwareDesignDoc': {
          raw = {
            systemOverview:
              'FocusFlow is a modular TypeScript web application and event-driven worker system. An HTTP API handles OAuth onboarding, webhook ingestion (Google Calendar & Slack Events), and the Team Analytics UI, while a Redis-backed BullMQ worker orchestrates time-bounded focus transitions, Slack DND sync, Break-Glass notifications, and ephemeral digest delivery.' +
              feedbackSuffix,
            architectureDiagram: [
              'flowchart TD',
              '  UI["Web App (Next.js)"] --> API["FocusFlow API (Fastify / TS)"]',
              '  GCAL["Google Calendar Webhooks"] --> API',
              '  SLACK["Slack Events & Interactivity"] --> API',
              '  API --> DB[("PostgreSQL (Encrypted Tokens & Rollups)")]',
              '  API --> Q[("Redis / BullMQ")]',
              '  Q --> WORKER["Sync & Digest Worker"]',
              '  WORKER --> SLACK_API["Slack Web API"]',
              '  WORKER --> GCAL_API["Google Calendar API"]',
              '  WORKER --> DB',
            ].join('\n'),
            sequenceDiagram: [
              'sequenceDiagram',
              '  participant Cal as Google Calendar',
              '  participant API as FocusFlow API',
              '  participant Q as BullMQ Queue',
              '  participant W as Sync Worker',
              '  participant Slk as Slack API',
              '  Cal->>API: Push webhook (event updated)',
              '  API->>Q: Enqueue syncFocusWindow(userId, start, end)',
              '  Q->>W: Trigger at focus start',
              '  W->>Slk: users.profile.set + dnd.setSnooze',
              '  Slk-->>W: 200 OK (recorded latency)',
            ].join('\n'),
            techStack: [
              { layer: 'Backend API & Workers', choice: 'TypeScript + Fastify + BullMQ', rationale: 'Shared Zod types across API/workers, high throughput, built-in delayed job scheduling for focus start/end.' },
              { layer: 'Frontend', choice: 'Next.js (App Router) + Tailwind CSS', rationale: 'Fast greenfield iteration for onboarding flows and Team Analytics dashboard.' },
              { layer: 'Primary Database', choice: 'PostgreSQL 16 + Drizzle ORM', rationale: 'Strong relational guarantees for orgs, OAuth credentials, focus sessions, and daily analytics rollups.' },
              { layer: 'Queue & Ephemeral Cache', choice: 'Redis 7', rationale: 'Powers BullMQ delayed jobs, Slack webhook deduplication, and 24h TTL digest queues.' },
            ],
            components: [
              {
                id: 'COMP-001',
                name: 'Auth & Encrypted Credential Vault',
                responsibility:
                  'Manages Google Calendar and Slack OAuth2 flows, token refresh, and AES-256-GCM envelope encryption/decryption of access and refresh tokens.',
                technology: 'Fastify + Node crypto (AES-256-GCM) + KMS master key',
                interfaces: ['POST /api/oauth/google/callback', 'POST /api/oauth/slack/callback', 'CredentialVault.getDecryptedToken()'],
                requirementIds: ['REQ-001', 'REQ-004'],
              },
              {
                id: 'COMP-002',
                name: 'Calendar-to-Slack Focus Sync Engine',
                responsibility:
                  'Ingests Google Calendar push webhooks, reconciles overlapping meetings vs. focus blocks, schedules BullMQ start/end jobs, and updates Slack DND + status within 15s p95.',
                technology: 'Fastify webhook router + BullMQ delayed jobs',
                interfaces: ['POST /webhooks/google-calendar', 'SyncEngine.reconcileUserSchedule()', 'SlackClient.applyFocusState()'],
                requirementIds: ['REQ-001', 'REQ-004'],
              },
              {
                id: 'COMP-003',
                name: 'Break-Glass & Digest Router',
                responsibility:
                  'Handles Slack DM/mention events during active focus windows, sends ephemeral sender notices with the Urgent Break-Glass action, queues truncated metadata with 24h TTL, and delivers post-focus digests.',
                technology: 'Slack Bolt / Events API handler + Redis TTL + BullMQ',
                interfaces: ['POST /webhooks/slack/events', 'POST /webhooks/slack/interactions', 'DigestService.deliverSessionDigest()'],
                requirementIds: ['REQ-002', 'REQ-004'],
              },
              {
                id: 'COMP-004',
                name: 'Privacy-First Analytics & Overlap Service',
                responsibility:
                  'Aggregates completed focus sessions and calendar availability into daily anonymized team rollups and computes shared overlap windows with a strict k>=5 member guardrail.',
                technology: 'PostgreSQL materialized rollups + Fastify REST endpoints',
                interfaces: ['GET /api/teams/:teamId/health', 'GET /api/teams/:teamId/overlap-windows'],
                requirementIds: ['REQ-003'],
              },
            ],
            adrs: [
              {
                id: 'ADR-001',
                title: 'Use BullMQ Delayed Jobs over Cron Polling for Focus Transitions',
                status: 'accepted',
                context:
                  'REQ-004 requires Calendar-to-Slack sync transitions within 15 seconds p95 while avoiding thundering-herd polling against Google Calendar.',
                optionsConsidered: [
                  {
                    name: 'Google Calendar Webhooks + BullMQ Delayed Jobs',
                    pros: ['Sub-5-second transition accuracy', 'Minimal Google API quota usage', 'Idempotent job keys per session'],
                    cons: ['Requires Redis and webhook channel renewal every 7 days'],
                  },
                  {
                    name: '1-minute Cron Polling Worker',
                    pros: ['Simpler initial implementation without webhooks'],
                    cons: ['Fails 15s p95 latency SLA', 'Hits API rate limits as user count scales'],
                  },
                ],
                decision: 'Adopt Google Calendar push webhooks paired with BullMQ delayed start/end jobs and a 6-day channel auto-renewal job.',
                consequences: 'Meets <15s p95 latency cleanly; requires monitoring webhook channel expiration.',
              },
              {
                id: 'ADR-002',
                title: 'Store Truncated Digest Metadata with Hard 24h TTL Instead of Full Message Archive',
                status: 'accepted',
                context:
                  'Enterprise customers are sensitive to third-party SaaS apps retaining Slack conversation histories (REQ-004).',
                optionsConsidered: [
                  {
                    name: 'Metadata + Permalink + 140-char Preview with 24h TTL',
                    pros: ['Dramatically lowers PII exposure', 'Simple automated expiration via Redis TTL + Postgres purge job'],
                    cons: ['Cannot search historical digests older than 24h'],
                  },
                  {
                    name: 'Full PostgreSQL Message Archive',
                    pros: ['Enables historical digest search'],
                    cons: ['Violates REQ-004 retention constraint and increases SOC2 scope'],
                  },
                ],
                decision: 'Persist only sender ID, permalink, timestamp, and 140-char preview with an enforced 24-hour TTL.',
                consequences: 'Satisfies REQ-004 strictly and simplifies enterprise security review.',
              },
            ],
            apiContracts: [
              {
                id: 'API-001',
                method: 'POST',
                path: '/webhooks/google-calendar',
                summary: 'Receive Google Calendar push notifications and trigger incremental schedule reconciliation.',
                authRequired: true,
                requestSchema: 'Headers: X-Goog-Channel-ID, X-Goog-Channel-Token, X-Goog-Resource-State',
                responseSchema: '{ "accepted": true } (202 Accepted)',
                errorCodes: ['401 Invalid channel token', '429 Rate limited'],
                requirementIds: ['REQ-001', 'REQ-004'],
              },
              {
                id: 'API-002',
                method: 'POST',
                path: '/webhooks/slack/events',
                summary: 'Ingest Slack DM/mention events during active focus windows and verify Slack signing secret.',
                authRequired: true,
                requestSchema: '{ "type": "event_callback", "event_id": "string", "event": { "type": "message", "user": "string", "channel": "string", "ts": "string" } }',
                responseSchema: '{ "ok": true } (200 OK within 3s)',
                errorCodes: ['401 Invalid Slack signature', '400 Malformed payload'],
                requirementIds: ['REQ-002', 'REQ-004'],
              },
              {
                id: 'API-003',
                method: 'POST',
                path: '/webhooks/slack/interactions',
                summary: 'Process Urgent Break-Glass button clicks and post-override feedback actions.',
                authRequired: true,
                requestSchema: '{ "payload": { "type": "block_actions", "user": { "id": "string" }, "actions": [{ "action_id": "break_glass_confirm", "value": "sessionId" }] } }',
                responseSchema: '{ "replace_original": true, "text": "Urgent alert sent." }',
                errorCodes: ['401 Invalid Slack signature', '404 Session expired'],
                requirementIds: ['REQ-002'],
              },
              {
                id: 'API-004',
                method: 'GET',
                path: '/api/teams/:teamId/health',
                summary: 'Return privacy-guarded weekly team focus metrics and overlap windows.',
                authRequired: true,
                requestSchema: 'Query: ?weeks=4 (requires Team Admin or EM role)',
                responseSchema: '{ "privacyLocked": false, "memberCount": 9, "avgFocusHoursPerWeek": 13.2, "fragmentationScore": 0.24, "overlapWindowsUtc": ["15:00-17:00"] }',
                errorCodes: ['401 Unauthorized', '403 Forbidden', '404 Team not found'],
                requirementIds: ['REQ-003'],
              },
            ],
            dataModels: [
              {
                id: 'MODEL-001',
                name: 'oauth_connections',
                description: 'Stores encrypted Google and Slack OAuth tokens per user.',
                fields: [
                  { name: 'id', type: 'uuid', constraints: 'PRIMARY KEY' },
                  { name: 'user_id', type: 'uuid', constraints: 'NOT NULL REFERENCES users(id)' },
                  { name: 'provider', type: 'text', constraints: "CHECK (provider IN ('google','slack'))" },
                  { name: 'access_token_enc', type: 'bytea', constraints: 'NOT NULL (AES-256-GCM)' },
                  { name: 'refresh_token_enc', type: 'bytea', constraints: 'NULLABLE (AES-256-GCM)' },
                  { name: 'iv', type: 'bytea', constraints: 'NOT NULL' },
                  { name: 'expires_at', type: 'timestamptz', constraints: 'NOT NULL' },
                ],
                indexes: ['UNIQUE(user_id, provider)'],
                requirementIds: ['REQ-001', 'REQ-004'],
              },
              {
                id: 'MODEL-002',
                name: 'focus_sessions',
                description: 'Tracks scheduled, active, and completed focus windows synced with Google Calendar.',
                fields: [
                  { name: 'id', type: 'uuid', constraints: 'PRIMARY KEY' },
                  { name: 'user_id', type: 'uuid', constraints: 'NOT NULL REFERENCES users(id)' },
                  { name: 'team_id', type: 'uuid', constraints: 'NOT NULL REFERENCES teams(id)' },
                  { name: 'external_event_id', type: 'text', constraints: 'NOT NULL' },
                  { name: 'starts_at', type: 'timestamptz', constraints: 'NOT NULL' },
                  { name: 'ends_at', type: 'timestamptz', constraints: 'NOT NULL' },
                  { name: 'status', type: 'text', constraints: "CHECK (status IN ('scheduled','active','completed','cancelled'))" },
                  { name: 'break_glass_count', type: 'int', constraints: 'DEFAULT 0' },
                ],
                indexes: ['UNIQUE(user_id, external_event_id)', 'INDEX(team_id, starts_at)'],
                requirementIds: ['REQ-001', 'REQ-002', 'REQ-003'],
              },
              {
                id: 'MODEL-003',
                name: 'digest_queue_items',
                description: 'Ephemeral queued Slack mentions held until a focus block ends, purged within 24h.',
                fields: [
                  { name: 'id', type: 'uuid', constraints: 'PRIMARY KEY' },
                  { name: 'focus_session_id', type: 'uuid', constraints: 'NOT NULL REFERENCES focus_sessions(id) ON DELETE CASCADE' },
                  { name: 'sender_slack_id', type: 'text', constraints: 'NOT NULL' },
                  { name: 'permalink', type: 'text', constraints: 'NOT NULL' },
                  { name: 'preview_140', type: 'varchar(140)', constraints: 'NOT NULL' },
                  { name: 'urgent_override', type: 'boolean', constraints: 'DEFAULT FALSE' },
                  { name: 'expires_at', type: 'timestamptz', constraints: 'NOT NULL (NOW() + 24h)' },
                ],
                indexes: ['INDEX(focus_session_id)', 'INDEX(expires_at)'],
                requirementIds: ['REQ-002', 'REQ-004'],
              },
            ],
            securityAndPrivacy: {
              authentication: 'Session-based auth via Google OAuth2 SSO with HTTP-only Secure SameSite=Lax cookies.',
              authorization: 'Workspace RBAC (`member`, `manager`, `admin`) enforced on all `/api/*` routes; Team Health endpoint enforces k>=5 member threshold server-side.',
              dataProtection: 'All OAuth tokens encrypted at rest via AES-256-GCM envelope encryption; digest previews auto-purged after 24 hours; zero plaintext token logging.',
              abuseMitigations: [
                'Verify Slack HMAC-SHA256 signing secret and timestamp replay window (< 5 min) on all Slack webhooks',
                'Verify Google Calendar X-Goog-Channel-Token per subscription',
                'Per-sender Break-Glass rate limit (max 3 overrides per recipient per day unless on-call)',
              ],
            },
            reliabilityAndFailureModes: [
              {
                failureMode: 'Slack API 429 Rate Limit during top-of-hour sync spike',
                impact: 'Delayed DND activation beyond 15s SLA',
                mitigation: 'Jitter non-urgent status jobs by 0–3s, enforce per-workspace BullMQ rate limiter, and retry with Retry-After header.',
              },
              {
                failureMode: 'Expired or revoked Google Calendar webhook channel',
                impact: 'Calendar edits stop syncing to Slack',
                mitigation: 'Run a scheduled channel-renewal worker every 6 days plus a 15-minute fallback reconciliation sweep for active users.',
              },
              {
                failureMode: 'Duplicate Slack event delivery',
                impact: 'Duplicate ephemeral auto-replies or digest entries',
                mitigation: 'Deduplicate `event_id` in Redis with a 10-minute TTL before processing.',
              },
            ],
            observability: {
              logging: 'Structured JSON logs (Pino) with correlation IDs and automatic redaction of auth headers and tokens.',
              metrics: [
                'focus_sync_latency_ms (p50, p95, p99)',
                'break_glass_overrides_total',
                'digest_purge_deleted_rows_total',
                'webhook_verification_failures_total',
              ],
              alerts: [
                'focus_sync_latency_ms p95 > 12s for 5 minutes',
                'BullMQ dead-letter queue depth > 25 jobs',
                'Digest TTL purge job fails 2 consecutive runs',
              ],
            },
            deploymentStrategy:
              'Single-region container deployment (API + Worker services) with managed multi-AZ PostgreSQL, managed Redis, zero-downtime rolling deploys, and automated Drizzle migrations on startup.',
          };
          break;
        }

        case 'TaskBreakdownOutput': {
          raw = {
            executionStrategy:
              'Build in vertical slices following the 3 PRD milestones: (1) Secure OAuth & Database foundation, (2) Calendar-to-Slack Focus Sync Engine, (3) Break-Glass & Ephemeral Digest Router, (4) Privacy-First Team Health Dashboard & E2E verification.' +
              feedbackSuffix,
            tasks: [
              {
                id: 'TASK-001',
                title: 'Database schema, Drizzle migrations, and AES-256-GCM Credential Vault',
                milestone: 'Milestone 1 — Core Focus Shield',
                summary:
                  'Provision PostgreSQL tables (`oauth_connections`, `focus_sessions`, `digest_queue_items`), implement AES-256-GCM envelope encryption for OAuth tokens, and wire Google + Slack OAuth callbacks.',
                category: 'data',
                effort: 'M',
                dependsOn: [],
                requirementIds: ['REQ-001', 'REQ-004'],
                componentIds: ['COMP-001'],
                apiIds: [],
                modelIds: ['MODEL-001', 'MODEL-002', 'MODEL-003'],
                implementationNotes: [
                  'Never log decrypted access or refresh tokens; add unit tests asserting log redaction.',
                  'Include `expires_at` index on `digest_queue_items` for fast TTL sweeps.',
                ],
                acceptanceChecks: [
                  'Migrations apply cleanly on a fresh PostgreSQL 16 instance',
                  'Unit test verifies encrypt -> decrypt round-trip and rejects tampered ciphertext',
                ],
                suggestedFiles: [
                  'src/db/schema.ts',
                  'src/security/credential-vault.ts',
                  'src/routes/oauth.ts',
                ],
                codingAgentPrompt:
                  'Implement Drizzle schema for MODEL-001, MODEL-002, and MODEL-003 plus COMP-001 (AES-256-GCM CredentialVault and Google/Slack OAuth callback routes) satisfying REQ-001 and REQ-004. Include unit tests for encryption integrity and token redaction.',
              },
              {
                id: 'TASK-002',
                title: 'Google Calendar webhook ingestion & BullMQ Slack Focus Sync Engine',
                milestone: 'Milestone 1 — Core Focus Shield',
                summary:
                  'Implement `POST /webhooks/google-calendar`, schedule reconciliation logic (meetings override auto-focus), BullMQ delayed focus start/end jobs, and Slack status + DND sync.',
                category: 'backend',
                effort: 'L',
                dependsOn: ['TASK-001'],
                requirementIds: ['REQ-001', 'REQ-004'],
                componentIds: ['COMP-002'],
                apiIds: ['API-001'],
                modelIds: ['MODEL-001', 'MODEL-002'],
                implementationNotes: [
                  'Verify `X-Goog-Channel-Token` before enqueuing work.',
                  'Use deterministic BullMQ job IDs (`focus-start:<sessionId>`) so rescheduled events cleanly replace old jobs.',
                  'Record `focus_sync_latency_ms` metric on every Slack transition.',
                ],
                acceptanceChecks: [
                  'Webhook triggers focus start/end jobs and calls mocked Slack API within 1s in integration test',
                  'Deleting a calendar event cancels the active focus session and clears Slack DND',
                ],
                suggestedFiles: [
                  'src/routes/webhooks-google.ts',
                  'src/workers/focus-sync.worker.ts',
                  'src/services/slack-presence.ts',
                ],
                codingAgentPrompt:
                  'Implement COMP-002 and API-001 (Google Calendar webhook endpoint, schedule reconciler, and BullMQ focus sync worker calling Slack DND/status APIs) satisfying REQ-001 and REQ-004. Add integration tests for create, shorten, and cancel calendar event flows.',
              },
              {
                id: 'TASK-003',
                title: 'Slack Break-Glass interceptor, ephemeral auto-reply, and 24h TTL Digest delivery',
                milestone: 'Milestone 2 — Break-Glass & Digest',
                summary:
                  'Implement Slack Events & Interactivity webhooks with HMAC verification, Redis `event_id` deduplication, Break-Glass override flow, post-focus digest delivery, and hourly 24h TTL purge worker.',
                category: 'integration',
                effort: 'L',
                dependsOn: ['TASK-002'],
                requirementIds: ['REQ-002', 'REQ-004'],
                componentIds: ['COMP-003'],
                apiIds: ['API-002', 'API-003'],
                modelIds: ['MODEL-002', 'MODEL-003'],
                implementationNotes: [
                  'Ignore bot messages (`subtype === "bot_message"`) to prevent infinite auto-reply loops.',
                  'Truncate stored message preview to 140 characters and set `expires_at = NOW() + 24h`.',
                ],
                acceptanceChecks: [
                  'Incoming DM during active focus sends ephemeral notice and inserts 1 digest item',
                  'Clicking Break-Glass sends immediate priority alert and increments `break_glass_count`',
                  'Purge job deletes all digest rows with `expires_at < NOW()`',
                ],
                suggestedFiles: [
                  'src/routes/webhooks-slack.ts',
                  'src/services/digest.service.ts',
                  'src/workers/digest-purge.worker.ts',
                ],
                codingAgentPrompt:
                  'Implement COMP-003, API-002, and API-003 (Slack HMAC-verified events and interactivity handlers, Redis event deduplication, Break-Glass immediate alert, post-focus digest delivery, and 24h TTL purge job) satisfying REQ-002 and REQ-004.',
              },
              {
                id: 'TASK-004',
                title: 'Privacy-first Team Focus Health API & Next.js Dashboard',
                milestone: 'Milestone 3 — Team Focus Health',
                summary:
                  'Build aggregated team focus rollup queries enforcing the k>=5 anonymity threshold, overlap window calculator, `GET /api/teams/:teamId/health`, and Manager Dashboard UI.',
                category: 'frontend',
                effort: 'M',
                dependsOn: ['TASK-002'],
                requirementIds: ['REQ-003'],
                componentIds: ['COMP-004'],
                apiIds: ['API-004'],
                modelIds: ['MODEL-002'],
                implementationNotes: [
                  'Enforce k>=5 active member check on the server—never ship individual rows to the browser.',
                  'Display timezone-aware overlap windows in the viewer’s local timezone.',
                ],
                acceptanceChecks: [
                  'API returns `privacyLocked: true` with null metrics when team has 4 active members',
                  'API returns aggregated focus hours and overlap windows when team has >= 5 active members',
                ],
                suggestedFiles: [
                  'src/services/team-analytics.service.ts',
                  'src/routes/teams.ts',
                  'web/app/team-health/page.tsx',
                ],
                codingAgentPrompt:
                  'Implement COMP-004 and API-004 (server-side k>=5 privacy-guarded team focus analytics service, overlap window calculator, and Next.js Team Health dashboard page) satisfying REQ-003. Include API tests verifying the k<5 privacy lock.',
              },
            ],
          };
          break;
        }

        case 'CritiqueReport': {
          const stageMatch = params.prompt.match(/STAGE:\s*(discovery|requirements|prd|sdd|tasks)/);
          const stage = (stageMatch?.[1] ?? 'discovery') as StageId;
          const attempt = (critiqueCounts.get(stage) ?? 0) + 1;
          critiqueCounts.set(stage, attempt);

          const triggerBlocker =
            options.simulateInitialBlockerStage === stage && attempt === 1;

          raw = {
            stage,
            overallScore: triggerBlocker ? 6 : 9,
            summary: triggerBlocker
              ? `Initial ${stage.toUpperCase()} draft has 1 blocker that should be resolved before human review.`
              : `Strong ${stage.toUpperCase()} artifact with clear traceability, realistic tradeoffs, and well-defined boundaries.`,
            findings: triggerBlocker
              ? [
                  {
                    persona: 'security-privacy',
                    severity: 'blocker',
                    targetId: 'REQ-004',
                    issue: 'Token revocation and replay-attack validation window are underspecified.',
                    recommendation:
                      'Specify HMAC replay window (<5 minutes) and automated token revocation handling.',
                  },
                ]
              : [
                  {
                    persona: 'staff-engineer',
                    severity: 'suggestion',
                    issue: 'Consider adding a manual `/focus` Slack slash command fallback for ad-hoc focus sessions.',
                    recommendation: 'Track as a fast-follow in Milestone 1 or 2.',
                  },
                  {
                    persona: 'ux-advocate',
                    severity: 'warning',
                    issue: 'Ensure ephemeral Break-Glass messages explain return times in the sender’s local timezone.',
                    recommendation: 'Format timestamps using Slack dynamic date tokens (`<!date^...>`).',
                  },
                ],
            approvedForGate: !triggerBlocker,
          };
          break;
        }

        default:
          throw new Error(`MockDemoProvider does not have a fixture for schema "${params.schemaName}".`);
      }

      return params.schema.parse(raw);
    },
  };
}
