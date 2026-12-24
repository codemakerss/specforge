import { API_FORMAT_CATALOG, PROVIDER_PRESETS } from '@specforge/core';

export interface RenderUiOptions {
  standaloneDemo?: boolean;
}

export function renderAgentStudioHtml(options: RenderUiOptions = {}): string {
  const isStandalone = Boolean(options.standaloneDemo);
  const formatsJson = JSON.stringify(API_FORMAT_CATALOG).replace(/<\//g, '<\\/');
  const presetsJson = JSON.stringify(PROVIDER_PRESETS).replace(/<\//g, '<\\/');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SpecForge Agent Studio — Q&amp;A Co-Pilot + Live Spec Canvas</title>
  <style>
    :root {
      --sf-canvas: #F0F4F9;
      --sf-surface: #FFFFFF;
      --sf-surface-low: #F8FAFD;
      --sf-surface-high: #E9EEF6;
      --sf-border: #DDE3EA;
      --sf-border-strong: #C4C7C5;
      --sf-text: #1F1F1F;
      --sf-text-muted: #444746;
      --sf-text-subtle: #5E5E5E;
      --sf-primary: #0B57D0;
      --sf-primary-hover: #0842A0;
      --sf-primary-container: #D3E3FD;
      --sf-on-primary-container: #041E49;
      --sf-success: #137333;
      --sf-success-bg: #E6F4EA;
      --sf-warning: #B06000;
      --sf-warning-bg: #FEF7E0;
      --sf-error: #B3261E;
      --sf-error-bg: #FCE8E6;
      --sf-radius-sm: 10px;
      --sf-radius-md: 16px;
      --sf-radius-lg: 24px;
      --sf-radius-pill: 9999px;
      --sf-shadow-1: 0 1px 2px rgba(0, 0, 0, 0.06), 0 1px 3px 1px rgba(0, 0, 0, 0.04);
      --sf-shadow-2: 0 2px 6px rgba(0, 0, 0, 0.08), 0 4px 12px rgba(11, 87, 208, 0.06);
      --sf-font-sans: "Google Sans", "Google Sans Text", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      --sf-font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }

    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      background: var(--sf-canvas);
      color: var(--sf-text);
      font-family: var(--sf-font-sans);
      font-size: 14px;
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }

    .app-shell {
      display: flex;
      flex-direction: column;
      height: 100vh;
      max-height: 100vh;
      overflow: hidden;
    }

    /* Top App Bar (Google Workspace M3) */
    .topbar {
      background: var(--sf-surface);
      border-bottom: 1px solid var(--sf-border);
      padding: 10px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-shrink: 0;
      z-index: 10;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }

    .brand-mark {
      width: 36px;
      height: 36px;
      border-radius: 12px;
      background: linear-gradient(135deg, #1A73E8 0%, #0B57D0 100%);
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 14px;
      letter-spacing: -0.02em;
      box-shadow: var(--sf-shadow-1);
      flex-shrink: 0;
    }

    .brand-title {
      font-size: 16px;
      font-weight: 600;
      letter-spacing: -0.01em;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .brand-sub {
      font-size: 12px;
      color: var(--sf-text-muted);
      margin: 0;
    }

    .topbar-controls {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    /* Material Design 3 Segmented Mode Switch */
    .mode-switch {
      display: inline-flex;
      align-items: center;
      padding: 3px;
      border-radius: var(--sf-radius-pill);
      background: var(--sf-surface-high);
      border: 1px solid var(--sf-border);
      gap: 2px;
    }

    .mode-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 13px;
      border-radius: var(--sf-radius-pill);
      border: none;
      background: transparent;
      color: var(--sf-text-muted);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.16s ease;
      white-space: nowrap;
    }

    .mode-btn:hover {
      color: var(--sf-text);
    }

    .mode-btn.active {
      background: var(--sf-surface);
      color: var(--sf-primary);
      font-weight: 600;
      box-shadow: var(--sf-shadow-1);
    }

    .chip-select {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: var(--sf-radius-pill);
      background: var(--sf-surface-low);
      border: 1px solid var(--sf-border);
      font-size: 12px;
      color: var(--sf-text-muted);
    }

    .chip-select select {
      border: none;
      background: transparent;
      color: var(--sf-text);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      outline: none;
      cursor: pointer;
    }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 7px 14px;
      border-radius: var(--sf-radius-pill);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      border: 1px solid transparent;
      transition: background 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
    }

    .btn-primary {
      background: var(--sf-primary);
      color: #FFFFFF;
    }
    .btn-primary:hover { background: var(--sf-primary-hover); box-shadow: var(--sf-shadow-1); }

    .btn-tonal {
      background: var(--sf-primary-container);
      color: var(--sf-on-primary-container);
    }
    .btn-tonal:hover { filter: brightness(0.97); }

    .btn-outlined {
      background: var(--sf-surface);
      border-color: var(--sf-border-strong);
      color: var(--sf-text);
    }
    .btn-outlined:hover { background: var(--sf-surface-low); }

    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: var(--sf-radius-pill);
      font-size: 12px;
      font-weight: 500;
      white-space: nowrap;
    }
    .pill-success { background: var(--sf-success-bg); color: var(--sf-success); }
    .pill-warning { background: var(--sf-warning-bg); color: var(--sf-warning); }
    .pill-error { background: var(--sf-error-bg); color: var(--sf-error); }
    .pill-primary { background: var(--sf-primary-container); color: var(--sf-on-primary-container); }
    .pill-neutral { background: var(--sf-surface-high); color: var(--sf-text-muted); }

    /* Mobile View Toggle */
    .mobile-switcher {
      display: none;
      background: var(--sf-surface);
      border-bottom: 1px solid var(--sf-border);
      padding: 8px 16px;
      gap: 8px;
    }

    .mobile-switcher button {
      flex: 1;
    }

    /* Main Split Workspace: Single Agent Entry Point (Left) + Live M3 Canvas (Right) */
    .workspace {
      flex: 1;
      display: grid;
      grid-template-columns: minmax(360px, 460px) minmax(0, 1fr);
      gap: 16px;
      padding: 16px;
      min-height: 0;
      overflow: hidden;
    }

    /* Classic Dashboard Mode (3-column Google M3 Workspace) */
    .workspace.mode-dashboard {
      grid-template-columns: 272px minmax(0, 1fr) 320px;
    }

    .workspace.mode-agent .dash-sidebar,
    .workspace.mode-agent .dash-inspector {
      display: none;
    }

    .workspace.mode-dashboard .agent-pane {
      display: none;
    }

    .dash-sidebar,
    .dash-inspector {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-height: 0;
      overflow-y: auto;
    }

    .side-card {
      background: var(--sf-surface);
      border: 1px solid var(--sf-border);
      border-radius: var(--sf-radius-lg);
      padding: 16px;
      box-shadow: var(--sf-shadow-1);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .side-title {
      font-size: 11.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--sf-text-muted);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .stepper-btn {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 12px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--sf-text-muted);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
      text-align: left;
      transition: all 0.14s ease;
    }

    .stepper-btn:hover {
      background: var(--sf-surface-low);
      color: var(--sf-text);
    }

    .stepper-btn.active {
      background: var(--sf-primary-container);
      color: var(--sf-on-primary-container);
      font-weight: 600;
    }

    .cov-track {
      height: 6px;
      border-radius: var(--sf-radius-pill);
      background: var(--sf-surface-high);
      overflow: hidden;
      margin-top: 4px;
    }

    .cov-fill {
      height: 100%;
      border-radius: var(--sf-radius-pill);
      background: var(--sf-success);
      transition: width 0.25s ease;
    }

    .field-input,
    .field-textarea {
      width: 100%;
      border: 1px solid var(--sf-border-strong);
      border-radius: 12px;
      background: var(--sf-surface-low);
      color: var(--sf-text);
      font-family: inherit;
      font-size: 12.5px;
      padding: 8px 11px;
      outline: none;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }

    .field-input:focus,
    .field-textarea:focus {
      border-color: var(--sf-primary);
      background: var(--sf-surface);
      box-shadow: 0 0 0 3px var(--sf-primary-container);
    }

    /* Left Pane: Conversational Agent Entry Point */
    .agent-pane {
      background: var(--sf-surface);
      border: 1px solid var(--sf-border);
      border-radius: var(--sf-radius-lg);
      box-shadow: var(--sf-shadow-1);
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }

    .agent-header {
      padding: 14px 18px;
      border-bottom: 1px solid var(--sf-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      background: var(--sf-surface-low);
    }

    .agent-header-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 600;
    }

    .spark-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--sf-primary);
      box-shadow: 0 0 0 4px var(--sf-primary-container);
    }

    .chat-feed {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .msg {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-width: 96%;
      animation: fadeUp 0.18s ease-out;
    }

    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .msg-user { align-self: flex-end; align-items: flex-end; }
    .msg-assistant { align-self: flex-start; align-items: flex-start; width: 100%; }

    .msg-bubble {
      padding: 11px 14px;
      border-radius: var(--sf-radius-md);
      font-size: 13.5px;
      line-height: 1.55;
      word-break: break-word;
    }

    .msg-user .msg-bubble {
      background: var(--sf-primary);
      color: #FFFFFF;
      border-bottom-right-radius: 4px;
    }

    .msg-assistant .msg-bubble {
      background: var(--sf-surface-low);
      border: 1px solid var(--sf-border);
      color: var(--sf-text);
      border-bottom-left-radius: 4px;
      width: 100%;
    }

    .tool-traces {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .tool-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-family: var(--sf-font-mono);
      font-size: 11px;
      padding: 3px 9px;
      border-radius: var(--sf-radius-pill);
      background: var(--sf-surface-high);
      color: var(--sf-text-muted);
      border: 1px solid var(--sf-border);
    }

    .tool-chip.ok { border-color: #B7DFC2; background: var(--sf-success-bg); color: var(--sf-success); }

    .qa-card {
      background: var(--sf-surface);
      border: 1px solid #A8C7FA;
      border-radius: var(--sf-radius-md);
      padding: 12px;
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .qa-card-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--sf-primary);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .qa-item {
      padding: 8px 10px;
      border-radius: var(--sf-radius-sm);
      background: var(--sf-surface-low);
      font-size: 12.5px;
    }

    .suggested-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding: 10px 16px 0;
    }

    .reply-chip {
      background: var(--sf-surface);
      border: 1px solid #A8C7FA;
      color: var(--sf-primary);
      border-radius: var(--sf-radius-pill);
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.15s ease;
    }
    .reply-chip:hover { background: var(--sf-primary-container); color: var(--sf-on-primary-container); }

    .composer-wrap {
      padding: 12px 14px 14px;
      border-top: 1px solid var(--sf-border);
      background: var(--sf-surface);
    }

    .composer {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      background: var(--sf-surface-low);
      border: 1px solid var(--sf-border-strong);
      border-radius: 22px;
      padding: 6px 8px 6px 14px;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }

    .composer:focus-within {
      border-color: var(--sf-primary);
      box-shadow: 0 0 0 3px var(--sf-primary-container);
      background: var(--sf-surface);
    }

    .composer textarea {
      flex: 1;
      border: none;
      background: transparent;
      resize: none;
      outline: none;
      font-family: inherit;
      font-size: 13.5px;
      color: var(--sf-text);
      max-height: 120px;
      padding: 6px 0;
      line-height: 1.45;
    }

    /* Right Pane: Live Material Design 3 Spec Canvas */
    .canvas-pane {
      background: var(--sf-surface);
      border: 1px solid var(--sf-border);
      border-radius: var(--sf-radius-lg);
      box-shadow: var(--sf-shadow-1);
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }

    .stage-rail {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 12px 18px;
      border-bottom: 1px solid var(--sf-border);
      background: var(--sf-surface-low);
      overflow-x: auto;
      flex-shrink: 0;
    }

    .stage-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: var(--sf-radius-pill);
      border: 1px solid transparent;
      background: transparent;
      color: var(--sf-text-muted);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.15s ease;
    }
    .stage-pill:hover { background: var(--sf-surface-high); color: var(--sf-text); }
    .stage-pill.active {
      background: var(--sf-primary-container);
      color: var(--sf-on-primary-container);
      font-weight: 600;
    }

    .stage-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--sf-border-strong);
    }
    .stage-dot.approved { background: var(--sf-success); }
    .stage-dot.draft { background: var(--sf-primary); }

    .canvas-body {
      flex: 1;
      overflow-y: auto;
      padding: 22px 24px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .section-head {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--sf-border);
    }

    .section-head h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
      letter-spacing: -0.015em;
    }

    .section-head p {
      margin: 4px 0 0;
      font-size: 13px;
      color: var(--sf-text-muted);
    }

    .m3-card {
      background: var(--sf-surface-low);
      border: 1px solid var(--sf-border);
      border-radius: var(--sf-radius-md);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .m3-card-elevated {
      background: var(--sf-surface);
      border: 1px solid var(--sf-border);
      border-radius: var(--sf-radius-md);
      padding: 16px;
      box-shadow: var(--sf-shadow-1);
    }

    .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }

    .mono-tag {
      font-family: var(--sf-font-mono);
      font-size: 11.5px;
      font-weight: 600;
      color: var(--sf-primary);
      background: var(--sf-primary-container);
      padding: 2px 8px;
      border-radius: 6px;
    }

    .critique-strip {
      background: var(--sf-surface-low);
      border: 1px solid var(--sf-border);
      border-radius: var(--sf-radius-md);
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .table-wrap {
      overflow-x: auto;
      border: 1px solid var(--sf-border);
      border-radius: var(--sf-radius-md);
      background: var(--sf-surface);
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
      text-align: left;
    }

    th {
      background: var(--sf-surface-low);
      color: var(--sf-text-muted);
      font-weight: 600;
      padding: 10px 12px;
      border-bottom: 1px solid var(--sf-border);
      white-space: nowrap;
    }

    td {
      padding: 10px 12px;
      border-bottom: 1px solid var(--sf-border);
      vertical-align: top;
    }

    tr:last-child td { border-bottom: none; }
    tr.clickable:hover td { background: var(--sf-surface-low); cursor: pointer; }
    tr.selected td { background: #EDF3FE; }

    .empty-state {
      margin: auto;
      text-align: center;
      max-width: 440px;
      padding: 36px 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }

    .empty-icon {
      width: 52px;
      height: 52px;
      border-radius: 16px;
      background: var(--sf-primary-container);
      color: var(--sf-primary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
      font-weight: 700;
    }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.45);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 50;
    }
    .modal-backdrop.open { display: flex; }

    .modal {
      background: var(--sf-surface);
      border: 1px solid var(--sf-border);
      border-radius: var(--sf-radius-lg);
      max-width: 760px;
      width: 100%;
      padding: 20px;
      box-shadow: var(--sf-shadow-2);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .code-pre {
      background: var(--sf-surface-low);
      border: 1px solid var(--sf-border);
      border-radius: var(--sf-radius-sm);
      padding: 12px;
      font-family: var(--sf-font-mono);
      font-size: 12px;
      overflow: auto;
      max-height: 360px;
      white-space: pre-wrap;
      margin: 0;
    }

    .preset-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .preset-chip {
      padding: 5px 10px;
      border-radius: var(--sf-radius-pill);
      border: 1px solid var(--sf-border);
      background: var(--sf-surface-low);
      color: var(--sf-text-muted);
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.14s ease;
    }
    .preset-chip:hover { border-color: var(--sf-primary); color: var(--sf-text); }
    .preset-chip.active {
      background: var(--sf-primary-container);
      border-color: var(--sf-primary);
      color: var(--sf-on-primary-container);
      font-weight: 600;
    }

    .form-field {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12px;
    }
    .form-field label {
      font-weight: 600;
      color: var(--sf-text-muted);
      font-size: 11.5px;
    }

    .modal-scroll {
      max-height: 78vh;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding-right: 4px;
    }

    @media (max-width: 980px) {
      .mobile-switcher { display: flex; }
      .workspace,
      .workspace.mode-dashboard {
        grid-template-columns: 1fr;
        padding: 10px;
        overflow-y: auto;
      }
      .workspace.mode-agent .agent-pane.mobile-hidden,
      .workspace.mode-agent .canvas-pane.mobile-hidden { display: none; }
      .workspace.mode-dashboard .mobile-switcher { display: none; }
      .workspace.mode-dashboard .canvas-pane { display: flex; min-height: 460px; }
      .grid-2, .grid-3 { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark">SF</div>
        <div>
          <h1 class="brand-title">
            SpecForge Agent Studio
            <span class="status-pill pill-primary">${isStandalone ? 'Interactive Prototype' : 'Live Engine v0.2'}</span>
          </h1>
          <p class="brand-sub" id="projectSubtitle">Single Q&amp;A Agent Entry Point + Live Material Design 3 Spec Canvas</p>
        </div>
      </div>

      <div class="topbar-controls">
        <div class="mode-switch" role="tablist" aria-label="Workspace Mode">
          <button id="modeBtnAgent" class="mode-btn active" role="tab" aria-selected="true" onclick="setUiMode('agent')">
            <span>✦</span>
            <span id="lblModeAgent">Agent Q&amp;A</span>
          </button>
          <button id="modeBtnDashboard" class="mode-btn" role="tab" aria-selected="false" onclick="setUiMode('dashboard')">
            <span>⊞</span>
            <span id="lblModeDashboard">Dashboard</span>
          </button>
        </div>

        <div class="mode-switch" role="group" aria-label="Language Switch">
          <button id="langBtnEn" class="mode-btn active" style="padding:5px 10px;" onclick="setUiLang('en')">EN</button>
          <button id="langBtnZh" class="mode-btn" style="padding:5px 10px;" onclick="setUiLang('zh')">中文</button>
        </div>

        <button id="modelSettingsBtn" class="btn btn-outlined" onclick="openModelSettings()" title="Configure LLM API Format, Base URL, Model &amp; Key">
          <span>⚙</span>
          <span id="activeModelLabel">mock · specforge-demo-v1</span>
        </button>

        <button class="status-pill pill-success" style="border:none;cursor:pointer;" onclick="setCanvasTab('traceability')" id="traceBadge">
          ● Traceability Ready
        </button>

        <button id="btnTopExport" class="btn btn-outlined" onclick="openExportModal()">Export Pack</button>
        <button id="btnTopDemo" class="btn btn-tonal" onclick="resetSession(true)">Load Demo</button>
      </div>
    </header>

    <div id="mobileSwitcher" class="mobile-switcher">
      <button id="mobBtnChat" class="btn btn-primary" onclick="setMobilePane('chat')">Q&amp;A Agent</button>
      <button id="mobBtnCanvas" class="btn btn-outlined" onclick="setMobilePane('canvas')">Live Spec Canvas</button>
    </div>

    <div id="workspace" class="workspace mode-agent">
      <!-- Dashboard Mode Left Sidebar: Pipeline Stepper & Coverage -->
      <aside id="dashSidebar" class="dash-sidebar" aria-label="Pipeline Navigation">
        <div class="side-card">
          <div class="side-title">
            <span id="lblPipelineStages">Pipeline Stages</span>
            <span id="dashProgressCount" style="font-family:var(--sf-font-mono);">0/5</span>
          </div>
          <nav id="dashStepper" style="display:flex;flex-direction:column;gap:4px;"></nav>
        </div>
        <div class="side-card">
          <div class="side-title">
            <span id="lblCoverageHealth">Coverage Health</span>
            <button id="btnCovMatrix" class="btn btn-outlined" style="padding:2px 8px;font-size:11px;" onclick="setCanvasTab('traceability')">Matrix</button>
          </div>
          <div id="dashCoverage" style="display:flex;flex-direction:column;gap:8px;font-size:12px;"></div>
        </div>
        <div class="side-card" style="background:var(--sf-surface-low);">
          <div class="side-title"><span id="lblPreferQa">Prefer Q&amp;A?</span></div>
          <p id="lblPreferQaDesc" style="margin:0;font-size:12px;color:var(--sf-text-muted);">Switch back to Agent Q&amp;A anytime—all signals, approvals, and revisions stay synced.</p>
          <button id="btnBackAgent" class="btn btn-tonal" onclick="setUiMode('agent')">✦ Switch to Agent Q&amp;A</button>
        </div>
      </aside>

      <!-- Single Entry Point: Conversational Q&A Agent -->
      <section id="agentPane" class="agent-pane" aria-label="SpecForge Q&A Agent">
        <div class="agent-header">
          <div class="agent-header-title">
            <span class="spark-dot"></span>
            <span id="lblAgentTitle">SpecForge PM &amp; Architect Agent</span>
          </div>
          <span class="status-pill pill-neutral" id="agentStatus">Ready</span>
        </div>

        <div id="chatFeed" class="chat-feed"></div>
        <div id="suggestedRow" class="suggested-row"></div>

        <div class="composer-wrap">
          <div class="composer">
            <textarea id="chatInput" rows="1" placeholder="Describe a product idea, paste customer notes, answer Q&amp;A, or say 'Approve'..." onkeydown="onComposerKeydown(event)"></textarea>
            <button id="sendBtn" class="btn btn-primary" onclick="sendCurrentMessage()">Send</button>
          </div>
        </div>
      </section>

      <!-- Live Material Design 3 Spec Canvas -->
      <section id="canvasPane" class="canvas-pane mobile-hidden" aria-label="Live Spec Canvas">
        <nav id="stageRail" class="stage-rail"></nav>
        <div id="canvasBody" class="canvas-body"></div>
      </section>

      <!-- Dashboard Mode Right Inspector: HITL Gate & Red-Team Board -->
      <aside id="dashInspector" class="dash-inspector" aria-label="HITL Gate and Red-Team Inspector">
        <div id="dashHitlCard" class="side-card"></div>
        <div id="dashCriticCard" class="side-card"></div>
      </aside>
    </div>
  </div>

  <!-- Model & API Settings Modal (All 9 LLM API Formats + 16 Presets) -->
  <div id="modelModal" class="modal-backdrop" onclick="if (event.target === this) closeModelSettings()">
    <div class="modal" style="max-width:820px;" role="dialog" aria-modal="true" aria-label="LLM Model &amp; API Settings">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--sf-border);padding-bottom:12px;">
        <div>
          <h3 id="lblModelModalTitle" style="margin:0;font-size:17px;">Model &amp; API Settings</h3>
          <p id="lblModelModalSub" style="margin:2px 0 0;font-size:12px;color:var(--sf-text-muted);">Supports all 9 LLM API wire formats, custom proxies, and local runners. Runtime API keys stay in memory and are never written to Git.</p>
        </div>
        <button id="btnModelClose" class="btn btn-outlined" onclick="closeModelSettings()">Close</button>
      </div>

      <div class="modal-scroll">
        <div class="form-field">
          <label id="lblPresets">Quick Provider Presets (16)</label>
          <div id="presetGrid" class="preset-grid"></div>
        </div>

        <div class="grid-2">
          <div class="form-field">
            <label id="lblApiFormat" for="cfgApiFormat">API Wire Format (9 Protocols)</label>
            <select id="cfgApiFormat" class="field-input" onchange="onApiFormatChange()"></select>
          </div>
          <div class="form-field">
            <label id="lblModelId" for="cfgModel">Model ID</label>
            <input id="cfgModel" class="field-input" type="text" placeholder="e.g. gemini-2.5-pro, gpt-4o, deepseek-chat" />
          </div>
        </div>

        <div id="formatMetaBox" class="m3-card" style="padding:10px 12px;gap:4px;font-size:12px;"></div>
        <div id="suggestedModelsRow" class="preset-grid"></div>

        <div class="grid-2">
          <div class="form-field">
            <label id="lblBaseUrl" for="cfgBaseUrl">Base URL (editable for proxies / gateways)</label>
            <input id="cfgBaseUrl" class="field-input" type="text" placeholder="https://api.openai.com/v1" />
          </div>
          <div class="form-field">
            <label id="lblApiKey" for="cfgApiKey">API Key / Token (runtime memory only)</label>
            <input id="cfgApiKey" class="field-input" type="password" placeholder="Leave blank to use Env Var or existing key" />
          </div>
        </div>

        <div class="grid-2">
          <div class="form-field">
            <label id="lblApiKeyEnv" for="cfgApiKeyEnv">Fallback Env Var Name</label>
            <input id="cfgApiKeyEnv" class="field-input" type="text" placeholder="e.g. OPENAI_API_KEY" />
          </div>
          <div class="form-field">
            <label for="cfgTemp"><span id="lblTemp">Temperature</span>: <span id="cfgTempVal" style="font-family:var(--sf-font-mono);color:var(--sf-primary);">0.2</span></label>
            <input id="cfgTemp" type="range" min="0" max="1" step="0.05" value="0.2" oninput="document.getElementById('cfgTempVal').textContent=this.value" />
          </div>
        </div>

        <!-- Format-Specific Enterprise / Local Fields -->
        <div id="azureFields" class="m3-card" style="display:none;">
          <strong style="font-size:12px;color:var(--sf-primary);">Azure OpenAI Settings</strong>
          <div class="grid-2">
            <div class="form-field">
              <label for="cfgAzureDeployment">Deployment Name</label>
              <input id="cfgAzureDeployment" class="field-input" type="text" placeholder="gpt-4o-prod" />
            </div>
            <div class="form-field">
              <label for="cfgAzureApiVersion">API Version</label>
              <input id="cfgAzureApiVersion" class="field-input" type="text" value="2024-10-21" />
            </div>
          </div>
        </div>

        <div id="vertexFields" class="m3-card" style="display:none;">
          <strong style="font-size:12px;color:var(--sf-primary);">Google Vertex AI Settings</strong>
          <div class="grid-2">
            <div class="form-field">
              <label for="cfgVertexProject">GCP Project ID</label>
              <input id="cfgVertexProject" class="field-input" type="text" placeholder="my-gcp-project" />
            </div>
            <div class="form-field">
              <label for="cfgVertexLocation">Location / Region</label>
              <input id="cfgVertexLocation" class="field-input" type="text" value="us-central1" />
            </div>
          </div>
        </div>

        <div id="bedrockFields" class="m3-card" style="display:none;">
          <strong style="font-size:12px;color:var(--sf-primary);">AWS Bedrock Converse Settings (Native SigV4)</strong>
          <div class="grid-2">
            <div class="form-field">
              <label for="cfgBedrockRegion">AWS Region</label>
              <input id="cfgBedrockRegion" class="field-input" type="text" value="us-east-1" />
            </div>
            <div class="form-field">
              <label for="cfgBedrockAccessKey">AWS Access Key ID</label>
              <input id="cfgBedrockAccessKey" class="field-input" type="text" placeholder="AKIA... (or AWS_ACCESS_KEY_ID env)" />
            </div>
          </div>
          <div class="grid-2">
            <div class="form-field">
              <label for="cfgBedrockSecretKey">AWS Secret Access Key</label>
              <input id="cfgBedrockSecretKey" class="field-input" type="password" placeholder="Secret key (runtime only)" />
            </div>
            <div class="form-field">
              <label for="cfgBedrockSessionToken">Session Token (optional)</label>
              <input id="cfgBedrockSessionToken" class="field-input" type="password" placeholder="Optional STS token" />
            </div>
          </div>
        </div>

        <div id="ollamaFields" class="m3-card" style="display:none;">
          <strong style="font-size:12px;color:var(--sf-primary);">Ollama Native (/api/chat) Options</strong>
          <div class="grid-2">
            <div class="form-field">
              <label for="cfgOllamaCtx">Context Window (num_ctx)</label>
              <input id="cfgOllamaCtx" class="field-input" type="number" value="16384" />
            </div>
            <div class="form-field">
              <label for="cfgOllamaKeepAlive">Keep Alive</label>
              <input id="cfgOllamaKeepAlive" class="field-input" type="text" value="5m" />
            </div>
          </div>
        </div>

        <div class="form-field">
          <label for="cfgHeaders">Custom HTTP Headers (optional JSON, e.g. {"HTTP-Referer":"https://example.com"})</label>
          <textarea id="cfgHeaders" class="field-textarea" rows="2" placeholder='{}'></textarea>
        </div>

        <div id="connTestResult" style="display:none;font-size:12.5px;padding:10px 12px;border-radius:12px;"></div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--sf-border);padding-top:12px;">
        <button id="testConnBtn" class="btn btn-outlined" onclick="testModelConnection()">⚡ Test Connection</button>
        <div style="display:flex;gap:8px;">
          <button id="btnModelCancel" class="btn btn-outlined" onclick="closeModelSettings()">Cancel</button>
          <button id="btnModelSave" class="btn btn-primary" onclick="saveModelSettings()">Save &amp; Apply</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Export Modal -->
  <div id="exportModal" class="modal-backdrop" onclick="if (event.target === this) closeExportModal()">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Export Coding-Agent Handoff">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <h3 id="lblExportTitle" style="margin:0;font-size:16px;">Coding-Agent Handoff &amp; GitHub Export</h3>
          <p id="lblExportSub" style="margin:2px 0 0;font-size:12px;color:var(--sf-text-muted);">Generated live from your approved SDD and Tasks</p>
        </div>
        <button id="btnExportClose" class="btn btn-outlined" onclick="closeExportModal()">Close</button>
      </div>
      <div style="display:flex;gap:8px;">
        <button id="expBtnHandoff" class="btn btn-tonal" onclick="switchExportMode('handoff')">CODING_AGENT_HANDOFF.md</button>
        <button id="expBtnIssues" class="btn btn-outlined" onclick="switchExportMode('issues')">github-issues.json</button>
      </div>
      <pre id="exportPre" class="code-pre"></pre>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button id="copyExportBtn" class="btn btn-primary" onclick="copyExportText()">Copy to Clipboard</button>
      </div>
    </div>
  </div>

  <script>
    const STANDALONE_MODE = ${isStandalone ? 'true' : 'false'};
    const API_FORMATS = ${formatsJson};
    const PRESETS = ${presetsJson};

    let session = {
      config: { projectName: 'FocusFlow', llm: { provider: 'mock', apiFormat: 'mock', preset: 'mock', model: 'specforge-demo-v1', temperature: 0.2 } },
      state: {
        projectName: 'FocusFlow',
        stageStatuses: { discovery: 'pending', requirements: 'pending', prd: 'pending', sdd: 'pending', tasks: 'pending' },
        signals: [],
        prdAnswers: [],
        sddAnswers: [],
        critiques: {},
        history: [],
      },
      messages: [],
      traceability: {
        passed: true,
        errors: [],
        warnings: [],
        coverage: {
          signalsReferencedByInsights: 100,
          insightsCoveredByRequirements: 100,
          mustHaveRequirementsCoveredByPrd: 100,
          prdRequirementsCoveredBySdd: 100,
          sddComponentsCoveredByTasks: 100,
        },
        matrix: [],
      },
      unslop: {
        readyForDev: false,
        score: 0,
        slopFindings: [],
        readinessChecks: [],
      },
      activeView: 'signals',
    };

    let uiMode = 'agent';
    let uiLang = 'en';
    try {
      const savedLang = window.localStorage && window.localStorage.getItem('specforge_lang');
      if (savedLang === 'zh' || savedLang === 'en') uiLang = savedLang;
    } catch (_) {}
    let selectedReqId = null;
    let editingKey = null;
    let activePresetId = 'mock';
    let exportCache = { handoffMarkdown: '', githubIssuesJson: '[]' };
    let exportMode = 'handoff';
    let isBusy = false;

    const I18N = {
      en: {
        modeAgent: 'Agent Q&A',
        modeDashboard: 'Dashboard',
        exportPack: 'Export Pack',
        loadDemo: 'Load Demo',
        agentTitle: 'SpecForge PM & Architect Agent',
        ready: 'Ready',
        thinking: 'Running agent tools...',
        send: 'Send',
        chatPlaceholder: "Describe a product idea, paste customer notes, answer Q&A, or say 'Approve'...",
        mobChat: 'Q&A Agent',
        mobCanvas: 'Live Spec Canvas',
        pipelineStages: 'Pipeline Stages',
        coverageHealth: 'Coverage Health',
        matrix: 'Matrix',
        preferQa: 'Prefer Q&A?',
        preferQaDesc: 'Switch back to Agent Q&A anytime—all signals, approvals, and revisions stay synced.',
        backToAgent: '✦ Switch to Agent Q&A',
        subAgent: ' · Agent Q&A Mode + Live Co-Editable M3 Canvas',
        subDash: ' · Classic Dashboard Mode (Synced with Agent)',
        tracePending: '● Traceability Pending',
        tracePass: '● Traceability: 100% PASS',
        traceErr: '● Traceability: ',
        tabSignals: 'Signals',
        tabDiscovery: 'Insights',
        tabRequirements: 'Requirements',
        tabGrill: 'Grill-Stack',
        tabPrd: 'PRD',
        tabSdd: 'SDD',
        tabTasks: 'Tasks',
        tabTraceability: 'Traceability',
        edit: '✎ Edit',
        save: 'Save',
        saveSync: 'Save & Sync',
        cancel: 'Cancel',
        copy: 'Copy',
        copied: 'Copied!',
        close: 'Close',
        modelTitle: 'Model & API Settings',
        modelSub: 'Supports all 9 LLM API wire formats, custom proxies, and local runners. Runtime API keys stay in memory and are never written to Git.',
        presets: 'Quick Provider Presets (16)',
        apiFormat: 'API Wire Format (9 Protocols)',
        modelId: 'Model ID',
        baseUrl: 'Base URL (editable for proxies / gateways)',
        apiKey: 'API Key / Token (runtime memory only)',
        apiKeyEnv: 'Fallback Env Var Name',
        temp: 'Temperature',
        testConn: '⚡ Test Connection',
        testing: 'Testing...',
        saveApply: 'Save & Apply',
        exportTitle: 'Coding-Agent Handoff & GitHub Export',
        exportSub: 'Generated live from your approved SDD and Tasks',
        copyClip: 'Copy to Clipboard',
        grillLockTitle: '🔒 Grill-Stack Frontier (PRD Draft Locked)',
        qaTitle: 'Clarifying Q&A before ',
        recommended: 'Recommended:',
        alternative: 'Alternative:',
        acceptRec: '✓ Accept Recommended',
        useAlt: 'Use Alternative',
        deferV2: 'Defer to v2',
        saveCustom: 'Save Custom',
        hitlGate: 'HITL Approval Gate',
        redTeam: 'Red-Team Critique Board',
        approveContinue: '✓ Approve & Continue',
        reqRevision: '↻ Request Revision',
        workspaceActions: 'Workspace Actions',
        grillControls: 'Grill-Stack Controls',
        readyForDev: 'Ready-for-Dev Score',
        addSignal: 'Add Customer Signal',
        ingestSignal: '+ Ingest Signal',
        approvedWord: 'approved',
      },
      zh: {
        modeAgent: '智能体问答',
        modeDashboard: '经典看板',
        exportPack: '导出交付包',
        loadDemo: '加载演示',
        agentTitle: 'SpecForge 产品与架构智能体',
        ready: '就绪',
        thinking: '正在执行智能体工具...',
        send: '发送',
        chatPlaceholder: '输入产品想法、粘贴客户访谈记录、回答追问，或输入 "Approve" 继续...',
        mobChat: '智能体问答',
        mobCanvas: '实时规格画布',
        pipelineStages: '流水线阶段',
        coverageHealth: '覆盖率健康度',
        matrix: '追踪矩阵',
        preferQa: '更喜欢对话？',
        preferQaDesc: '可随时切回智能体问答模式，所有信号、审批与修改记录实时同步。',
        backToAgent: '✦ 切换到智能体问答',
        subAgent: ' · 智能体问答模式 + 实时可编辑 M3 画布',
        subDash: ' · 经典看板模式（与智能体实时同步）',
        tracePending: '● 追踪校验待生成',
        tracePass: '● 全链路追踪: 100% 通过',
        traceErr: '● 追踪异常: ',
        tabSignals: '客户信号',
        tabDiscovery: '需求洞察',
        tabRequirements: '产品需求',
        tabGrill: '深度追问',
        tabPrd: 'PRD 文档',
        tabSdd: 'SDD 设计',
        tabTasks: '开发任务',
        tabTraceability: '全链路追踪',
        edit: '✎ 编辑',
        save: '保存',
        saveSync: '保存并同步',
        cancel: '取消',
        copy: '复制',
        copied: '已复制!',
        close: '关闭',
        modelTitle: '模型与 API 设置',
        modelSub: '支持全部 9 种主流 LLM API 协议、自定义中转网关与本地模型。运行时密钥仅保存在内存中，不会写入 Git。',
        presets: '快速厂商预设 (16)',
        apiFormat: 'API 通信协议格式 (9 种)',
        modelId: '模型 ID',
        baseUrl: '接口地址 Base URL（支持自定义代理/网关）',
        apiKey: 'API Key / 令牌（仅运行时内存保存）',
        apiKeyEnv: '备用环境变量名',
        temp: '采样温度 Temperature',
        testConn: '⚡ 测试连通性',
        testing: '测试中...',
        saveApply: '保存并应用',
        exportTitle: '编程智能体交付包 & GitHub Issues 导出',
        exportSub: '基于已审批的 SDD 与开发任务实时生成',
        copyClip: '复制到剪贴板',
        grillLockTitle: '🔒 Grill-Stack 决策前沿（PRD 草稿已锁定）',
        qaTitle: '澄清问答 · 阶段: ',
        recommended: '推荐方案：',
        alternative: '备选方案：',
        acceptRec: '✓ 采纳推荐方案',
        useAlt: '使用备选方案',
        deferV2: '延后至 v2',
        saveCustom: '保存自定义决策',
        hitlGate: '人工审批门禁 (HITL)',
        redTeam: '红队评审委员会',
        approveContinue: '✓ 批准并继续',
        reqRevision: '↻ 提交反馈并修订',
        workspaceActions: '工作区快捷操作',
        grillControls: 'Grill-Stack 控制',
        readyForDev: '开发就绪度评分',
        addSignal: '新增客户反馈信号',
        ingestSignal: '+ 录入信号',
        approvedWord: '已审批',
      },
    };

    function t(key) {
      return (I18N[uiLang] && I18N[uiLang][key]) || I18N.en[key] || key;
    }

    function setUiLang(lang) {
      uiLang = lang === 'zh' ? 'zh' : 'en';
      try {
        window.localStorage && window.localStorage.setItem('specforge_lang', uiLang);
      } catch (_) {}
      applyStaticI18n();
      renderAll();
    }

    function applyStaticI18n() {
      const bEn = document.getElementById('langBtnEn');
      const bZh = document.getElementById('langBtnZh');
      if (bEn) bEn.className = 'mode-btn ' + (uiLang === 'en' ? 'active' : '');
      if (bZh) bZh.className = 'mode-btn ' + (uiLang === 'zh' ? 'active' : '');
      document.documentElement.lang = uiLang === 'zh' ? 'zh-CN' : 'en';

      const setTxt = (id, key) => {
        const el = document.getElementById(id);
        if (el) el.textContent = t(key);
      };
      setTxt('lblModeAgent', 'modeAgent');
      setTxt('lblModeDashboard', 'modeDashboard');
      setTxt('btnTopExport', 'exportPack');
      setTxt('btnTopDemo', 'loadDemo');
      setTxt('lblAgentTitle', 'agentTitle');
      setTxt('sendBtn', 'send');
      setTxt('mobBtnChat', 'mobChat');
      setTxt('mobBtnCanvas', 'mobCanvas');
      setTxt('lblPipelineStages', 'pipelineStages');
      setTxt('lblCoverageHealth', 'coverageHealth');
      setTxt('btnCovMatrix', 'matrix');
      setTxt('lblPreferQa', 'preferQa');
      setTxt('lblPreferQaDesc', 'preferQaDesc');
      setTxt('btnBackAgent', 'backToAgent');
      setTxt('lblModelModalTitle', 'modelTitle');
      setTxt('lblModelModalSub', 'modelSub');
      setTxt('btnModelClose', 'close');
      setTxt('lblPresets', 'presets');
      setTxt('lblApiFormat', 'apiFormat');
      setTxt('lblModelId', 'modelId');
      setTxt('lblBaseUrl', 'baseUrl');
      setTxt('lblApiKey', 'apiKey');
      setTxt('lblApiKeyEnv', 'apiKeyEnv');
      setTxt('lblTemp', 'temp');
      setTxt('testConnBtn', 'testConn');
      setTxt('btnModelCancel', 'cancel');
      setTxt('btnModelSave', 'saveApply');
      setTxt('lblExportTitle', 'exportTitle');
      setTxt('lblExportSub', 'exportSub');
      setTxt('btnExportClose', 'close');
      setTxt('copyExportBtn', 'copyClip');

      const inp = document.getElementById('chatInput');
      if (inp) inp.placeholder = t('chatPlaceholder');
      if (!isBusy) {
        const st = document.getElementById('agentStatus');
        if (st) st.textContent = t('ready');
      }
    }

    const RAIL_TABS = [
      { id: 'signals', key: 'tabSignals' },
      { id: 'discovery', key: 'tabDiscovery' },
      { id: 'requirements', key: 'tabRequirements' },
      { id: 'grill', key: 'tabGrill' },
      { id: 'prd', key: 'tabPrd' },
      { id: 'sdd', key: 'tabSdd' },
      { id: 'tasks', key: 'tabTasks' },
      { id: 'traceability', key: 'tabTraceability' },
    ];

    function esc(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function formatMarkdownLite(text) {
      return esc(text)
        .replace(/\\*\\*(.+?)\\*\\*/g, '<strong>$1</strong>')
        .replace(/\`([^\`]+)\`/g, '<code style="font-family:var(--sf-font-mono);font-size:12px;background:var(--sf-surface-high);padding:1px 5px;border-radius:4px;">$1</code>')
        .replace(/\\n/g, '<br />');
    }

    function setMobilePane(pane) {
      const chat = document.getElementById('agentPane');
      const canvas = document.getElementById('canvasPane');
      const b1 = document.getElementById('mobBtnChat');
      const b2 = document.getElementById('mobBtnCanvas');
      if (pane === 'chat') {
        chat.classList.remove('mobile-hidden');
        canvas.classList.add('mobile-hidden');
        b1.className = 'btn btn-primary';
        b2.className = 'btn btn-outlined';
      } else {
        chat.classList.add('mobile-hidden');
        canvas.classList.remove('mobile-hidden');
        b1.className = 'btn btn-outlined';
        b2.className = 'btn btn-primary';
      }
    }

    function setBusy(busy, label) {
      isBusy = busy;
      document.getElementById('sendBtn').disabled = busy;
      const badge = document.getElementById('agentStatus');
      badge.textContent = label || (busy ? t('thinking') : t('ready'));
      badge.className = 'status-pill ' + (busy ? 'pill-primary' : 'pill-neutral');
    }

    function setUiMode(mode) {
      uiMode = mode === 'dashboard' ? 'dashboard' : 'agent';
      const ws = document.getElementById('workspace');
      const bAgent = document.getElementById('modeBtnAgent');
      const bDash = document.getElementById('modeBtnDashboard');
      const mob = document.getElementById('mobileSwitcher');

      ws.className = 'workspace mode-' + uiMode;
      bAgent.className = 'mode-btn ' + (uiMode === 'agent' ? 'active' : '');
      bAgent.setAttribute('aria-selected', uiMode === 'agent' ? 'true' : 'false');
      bDash.className = 'mode-btn ' + (uiMode === 'dashboard' ? 'active' : '');
      bDash.setAttribute('aria-selected', uiMode === 'dashboard' ? 'true' : 'false');
      if (mob) mob.style.display = uiMode === 'dashboard' ? 'none' : '';
      renderAll();
    }

    function setCanvasTab(tabId) {
      session.activeView = tabId;
      renderAll();
    }

    function onComposerKeydown(e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendCurrentMessage();
      }
    }

    async function sendCurrentMessage() {
      const input = document.getElementById('chatInput');
      const text = input.value.trim();
      if (!text || isBusy) return;
      input.value = '';
      await sendMessage(text);
    }

    async function sendMessage(text) {
      if (!text || isBusy) return;
      setBusy(true, 'Running agent tools...');

      // Optimistically show user message
      session.messages.push({
        id: 'tmp-' + Date.now(),
        role: 'user',
        content: text,
        timestamp: new Date().toISOString(),
      });
      renderChat();

      try {
        if (STANDALONE_MODE) {
          await new Promise((r) => setTimeout(r, 280));
          runStandaloneTurn(text);
        } else {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text, language: uiLang }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Chat request failed');
          session.state = data.state;
          session.traceability = data.traceability;
          if (data.unslop) session.unslop = data.unslop;
          session.activeView = data.activeView;
          session.messages.push(data.message);
        }
      } catch (err) {
        session.messages.push({
          id: 'err-' + Date.now(),
          role: 'assistant',
          content: 'Error: ' + (err && err.message ? err.message : String(err)),
          timestamp: new Date().toISOString(),
        });
      } finally {
        setBusy(false, 'Ready');
        renderAll();
      }
    }

    function updateActiveModelBadge() {
      const llm = session.config.llm || {};
      const fmt = llm.apiFormat || llm.provider || 'mock';
      const lbl = document.getElementById('activeModelLabel');
      if (lbl) lbl.textContent = fmt + ' · ' + (llm.model || 'specforge-demo-v1');
    }

    function openModelSettings() {
      const llm = session.config.llm || {};
      activePresetId = llm.preset || (llm.provider === 'mock' ? 'mock' : '');

      const fmtSelect = document.getElementById('cfgApiFormat');
      fmtSelect.innerHTML = API_FORMATS.map(
        (f) => '<option value="' + esc(f.id) + '">' + esc(f.label) + ' (' + esc(f.id) + ')</option>',
      ).join('');
      fmtSelect.value = llm.apiFormat || (llm.provider === 'google' ? 'gemini' : llm.provider === 'openai' || llm.provider === 'openai-compatible' ? 'openai-chat' : llm.provider || 'mock');

      document.getElementById('cfgModel').value = llm.model || '';
      document.getElementById('cfgBaseUrl').value = llm.baseUrl || '';
      document.getElementById('cfgApiKey').value = '';
      document.getElementById('cfgApiKeyEnv').value = llm.apiKeyEnv || '';
      document.getElementById('cfgTemp').value = String(llm.temperature ?? 0.2);
      document.getElementById('cfgTempVal').textContent = String(llm.temperature ?? 0.2);
      document.getElementById('cfgHeaders').value = llm.headers ? JSON.stringify(llm.headers, null, 2) : '';

      document.getElementById('cfgAzureDeployment').value = (llm.azure && llm.azure.deployment) || '';
      document.getElementById('cfgAzureApiVersion').value = (llm.azure && llm.azure.apiVersion) || '2024-10-21';
      document.getElementById('cfgVertexProject').value = (llm.vertex && llm.vertex.projectId) || '';
      document.getElementById('cfgVertexLocation').value = (llm.vertex && llm.vertex.location) || 'us-central1';
      document.getElementById('cfgBedrockRegion').value = (llm.bedrock && llm.bedrock.region) || 'us-east-1';
      document.getElementById('cfgBedrockAccessKey').value = '';
      document.getElementById('cfgBedrockSecretKey').value = '';
      document.getElementById('cfgBedrockSessionToken').value = '';
      document.getElementById('cfgOllamaCtx').value = String((llm.ollama && llm.ollama.numCtx) || 16384);
      document.getElementById('cfgOllamaKeepAlive').value = (llm.ollama && llm.ollama.keepAlive) || '5m';

      const testBox = document.getElementById('connTestResult');
      testBox.style.display = 'none';
      testBox.textContent = '';

      renderPresetChips();
      onApiFormatChange(true);
      document.getElementById('modelModal').classList.add('open');
    }

    function closeModelSettings() {
      document.getElementById('modelModal').classList.remove('open');
    }

    function renderPresetChips() {
      const grid = document.getElementById('presetGrid');
      grid.innerHTML = PRESETS.map(
        (p) =>
          '<button type="button" class="preset-chip ' +
          (activePresetId === p.id ? 'active' : '') +
          '" onclick="applyPreset(\\'' +
          esc(p.id) +
          '\\')">' +
          esc(p.label) +
          '</button>',
      ).join('');

      const preset = PRESETS.find((p) => p.id === activePresetId);
      const suggRow = document.getElementById('suggestedModelsRow');
      if (preset && preset.suggestedModels.length > 1) {
        suggRow.innerHTML =
          '<span style="font-size:11px;color:var(--sf-text-subtle);align-self:center;margin-right:4px;">Suggested models:</span>' +
          preset.suggestedModels
            .map(
              (m) =>
                '<button type="button" class="preset-chip" onclick="document.getElementById(\\'cfgModel\\').value=\\'' +
                esc(m) +
                '\\'">' +
                esc(m) +
                '</button>',
            )
            .join('');
      } else {
        suggRow.innerHTML = '';
      }
    }

    function applyPreset(presetId) {
      const p = PRESETS.find((item) => item.id === presetId);
      if (!p) return;
      activePresetId = p.id;
      document.getElementById('cfgApiFormat').value = p.apiFormat;
      document.getElementById('cfgModel').value = p.defaultModel;
      document.getElementById('cfgBaseUrl').value = p.baseUrl;
      document.getElementById('cfgApiKeyEnv').value = p.apiKeyEnv;
      renderPresetChips();
      onApiFormatChange(true);
    }

    function onApiFormatChange(preserveInputs) {
      const fmtId = document.getElementById('cfgApiFormat').value;
      const meta = API_FORMATS.find((f) => f.id === fmtId);
      const box = document.getElementById('formatMetaBox');
      if (meta) {
        box.innerHTML =
          '<div><strong>Protocol:</strong> <code>' + esc(meta.endpointShape) + '</code> · <strong>Auth:</strong> <code>' + esc(meta.authScheme) + '</code></div>' +
          '<div style="color:var(--sf-text-muted);">' + esc(meta.description) + '</div>';
        if (!preserveInputs) {
          document.getElementById('cfgBaseUrl').value = meta.defaultBaseUrl;
          document.getElementById('cfgApiKeyEnv').value = meta.defaultEnvVar;
        }
      }
      document.getElementById('azureFields').style.display = fmtId === 'azure-openai' ? 'flex' : 'none';
      document.getElementById('vertexFields').style.display = fmtId === 'vertex-ai' ? 'flex' : 'none';
      document.getElementById('bedrockFields').style.display = fmtId === 'bedrock-converse' ? 'flex' : 'none';
      document.getElementById('ollamaFields').style.display = fmtId === 'ollama-native' ? 'flex' : 'none';
    }

    function buildProviderPayloadFromForm() {
      const apiFormat = document.getElementById('cfgApiFormat').value;
      const meta = API_FORMATS.find((f) => f.id === apiFormat);
      const preset = PRESETS.find((p) => p.id === activePresetId);
      const baseUrl = document.getElementById('cfgBaseUrl').value.trim();
      const model = document.getElementById('cfgModel').value.trim() || (preset ? preset.defaultModel : 'gpt-4o');
      const apiKey = document.getElementById('cfgApiKey').value.trim();
      const apiKeyEnv = document.getElementById('cfgApiKeyEnv').value.trim();
      const temperature = Number(document.getElementById('cfgTemp').value);
      const rawHeaders = document.getElementById('cfgHeaders').value.trim();
      let headers = undefined;
      if (rawHeaders) {
        headers = JSON.parse(rawHeaders);
      }

      let provider = (preset && preset.apiFormat === apiFormat ? preset.provider : meta ? meta.defaultProvider : 'openai-compatible');
      if (apiFormat === 'openai-chat' && baseUrl && !baseUrl.includes('api.openai.com')) {
        provider = 'openai-compatible';
      }

      const payload = {
        provider,
        apiFormat,
        preset: activePresetId || undefined,
        model,
        baseUrl: baseUrl || undefined,
        apiKeyEnv: apiKeyEnv || undefined,
        ...(apiKey ? { apiKey } : {}),
        ...(headers ? { headers } : {}),
        temperature: Number.isFinite(temperature) ? temperature : 0.2,
      };

      if (apiFormat === 'azure-openai') {
        payload.azure = {
          deployment: document.getElementById('cfgAzureDeployment').value.trim() || model,
          apiVersion: document.getElementById('cfgAzureApiVersion').value.trim() || '2024-10-21',
        };
      } else if (apiFormat === 'vertex-ai') {
        payload.vertex = {
          projectId: document.getElementById('cfgVertexProject').value.trim() || undefined,
          location: document.getElementById('cfgVertexLocation').value.trim() || 'us-central1',
        };
      } else if (apiFormat === 'bedrock-converse') {
        const ak = document.getElementById('cfgBedrockAccessKey').value.trim();
        const sk = document.getElementById('cfgBedrockSecretKey').value.trim();
        const st = document.getElementById('cfgBedrockSessionToken').value.trim();
        payload.bedrock = {
          region: document.getElementById('cfgBedrockRegion').value.trim() || 'us-east-1',
          ...(ak ? { accessKeyId: ak } : {}),
          ...(sk ? { secretAccessKey: sk } : {}),
          ...(st ? { sessionToken: st } : {}),
        };
      } else if (apiFormat === 'ollama-native') {
        payload.ollama = {
          numCtx: Number(document.getElementById('cfgOllamaCtx').value) || 16384,
          keepAlive: document.getElementById('cfgOllamaKeepAlive').value.trim() || '5m',
        };
      }
      return payload;
    }

    async function testModelConnection() {
      const box = document.getElementById('connTestResult');
      const btn = document.getElementById('testConnBtn');
      btn.disabled = true;
      btn.textContent = 'Testing...';
      try {
        const payload = buildProviderPayloadFromForm();
        let result;
        if (STANDALONE_MODE) {
          await new Promise((r) => setTimeout(r, 220));
          result =
            payload.apiFormat === 'mock'
              ? { ok: true, latencyMs: 1, message: 'Mock Demo provider ready (zero API key required).' }
              : {
                  ok: true,
                  latencyMs: 42,
                  message:
                    'Standalone preview validated config for ' +
                    payload.apiFormat +
                    ' (' +
                    payload.model +
                    '). Launch \`npm run web\` to ping live external APIs.',
                };
        } else {
          const res = await fetch('/api/provider/test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          result = await res.json();
        }
        box.style.display = 'block';
        box.style.background = result.ok ? 'var(--sf-success-bg)' : 'var(--sf-error-bg)';
        box.style.color = result.ok ? 'var(--sf-success)' : 'var(--sf-error)';
        box.textContent = (result.ok ? '✓ ' : '✗ ') + result.message + (result.latencyMs != null ? ' (' + result.latencyMs + 'ms)' : '');
      } catch (err) {
        box.style.display = 'block';
        box.style.background = 'var(--sf-error-bg)';
        box.style.color = 'var(--sf-error)';
        box.textContent = '✗ ' + (err && err.message ? err.message : String(err));
      } finally {
        btn.disabled = false;
        btn.textContent = '⚡ Test Connection';
      }
    }

    async function saveModelSettings() {
      const box = document.getElementById('connTestResult');
      try {
        const payload = buildProviderPayloadFromForm();
        if (STANDALONE_MODE) {
          session.config.llm = { ...payload, apiKey: undefined };
        } else {
          const res = await fetch('/api/provider', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Failed to save provider settings');
          session.config = data.config;
        }
        updateActiveModelBadge();
        session.messages.push({
          id: 'prov-' + Date.now(),
          role: 'assistant',
          content:
            'Updated Model Settings to **' +
            payload.apiFormat +
            ' · ' +
            payload.model +
            '**' +
            (payload.baseUrl ? ' (\`' + payload.baseUrl + '\`)' : '') +
            '.',
          timestamp: new Date().toISOString(),
        });
        closeModelSettings();
        renderAll();
      } catch (err) {
        box.style.display = 'block';
        box.style.background = 'var(--sf-error-bg)';
        box.style.color = 'var(--sf-error)';
        box.textContent = '✗ ' + (err && err.message ? err.message : String(err));
      }
    }

    function startInlineEdit(key) {
      editingKey = key;
      renderCanvas();
    }

    function cancelInlineEdit() {
      editingKey = null;
      renderCanvas();
    }

    async function saveInlineEdit(entity, id) {
      let edit = null;
      if (entity === 'signal') {
        const content = document.getElementById('ed-sig-content-' + id).value.trim();
        const author = document.getElementById('ed-sig-author-' + id).value.trim();
        const segment = document.getElementById('ed-sig-segment-' + id).value.trim();
        if (!content) return;
        edit = { entity: 'signal', id, content, author, segment };
      } else if (entity === 'insight') {
        const title = document.getElementById('ed-ins-title-' + id).value.trim();
        const jobToBeDone = document.getElementById('ed-ins-jtbd-' + id).value.trim();
        const severity = document.getElementById('ed-ins-sev-' + id).value;
        if (!title || !jobToBeDone) return;
        edit = { entity: 'insight', id, title, jobToBeDone, severity };
      } else if (entity === 'requirement') {
        const title = document.getElementById('ed-req-title-' + id).value.trim();
        const description = document.getElementById('ed-req-desc-' + id).value.trim();
        const priority = document.getElementById('ed-req-prio-' + id).value;
        if (!title || !description) return;
        edit = { entity: 'requirement', id, title, description, priority };
      } else if (entity === 'prd') {
        const tagline = document.getElementById('ed-prd-tagline').value.trim();
        const executiveSummary = document.getElementById('ed-prd-summary').value.trim();
        if (!executiveSummary) return;
        edit = { entity: 'prd', tagline, executiveSummary };
      } else if (entity === 'sdd') {
        const systemOverview = document.getElementById('ed-sdd-overview').value.trim();
        if (!systemOverview) return;
        edit = { entity: 'sdd', systemOverview };
      } else if (entity === 'task') {
        const title = document.getElementById('ed-task-title-' + id).value.trim();
        const codingAgentPrompt = document.getElementById('ed-task-prompt-' + id).value.trim();
        if (!title || !codingAgentPrompt) return;
        edit = { entity: 'task', id, title, codingAgentPrompt };
      }
      editingKey = null;
      if (edit) {
        await performDashboardAction({ type: 'edit_artifact', edit });
      }
    }

    function submitCustomGrillAnswer(decisionId) {
      const el = document.getElementById('grill-custom-' + decisionId);
      const val = el ? el.value.trim() : '';
      if (!val) {
        el && el.focus();
        return;
      }
      performDashboardAction({
        type: 'answer_grill',
        answers: [{ decisionId, answer: val, defer: false }],
      });
    }

    async function resetSession(loadDemo) {
      if (isBusy) return;
      setBusy(true, 'Resetting...');
      try {
        if (STANDALONE_MODE) {
          initStandaloneState(loadDemo);
        } else {
          const res = await fetch('/api/reset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ loadDemo: Boolean(loadDemo) }),
          });
          const data = await res.json();
          session.state = data.state;
          session.traceability = data.traceability;
          if (data.unslop) session.unslop = data.unslop;
          session.activeView = data.activeView;
          session.messages = [data.message];
        }
      } finally {
        setBusy(false, 'Ready');
        renderAll();
      }
    }

    function renderChat() {
      const feed = document.getElementById('chatFeed');
      feed.innerHTML = session.messages
        .map((m) => {
          const toolsHtml =
            m.toolCalls && m.toolCalls.length
              ? '<div class="tool-traces">' +
                m.toolCalls
                  .map(
                    (t) =>
                      '<span class="tool-chip ' +
                      (t.status === 'ok' ? 'ok' : '') +
                      '">✓ ' +
                      esc(t.toolName) +
                      ': ' +
                      esc(t.summary) +
                      '</span>',
                  )
                  .join('') +
                '</div>'
              : '';

          const qaHtml =
            m.pendingQuestions && m.pendingQuestions.questions.length
              ? '<div class="qa-card">' +
                '<div class="qa-card-title">' +
                esc(t('qaTitle')) +
                esc(m.pendingQuestions.stage.toUpperCase()) +
                '</div>' +
                m.pendingQuestions.questions
                  .map(
                    (q) =>
                      '<div class="qa-item"><strong>' +
                      esc(q.id) +
                      ':</strong> ' +
                      esc(q.question) +
                      '<div style="color:var(--sf-text-muted);font-size:11.5px;margin-top:3px;">' + esc(t('recommended')) + ' ' +
                      esc(q.defaultAssumption) +
                      '</div></div>',
                  )
                  .join('') +
                '</div>'
              : '';

          const grillHtml =
            m.activeGrillFrontier && m.activeGrillFrontier.length
              ? '<div class="qa-card" style="border-color:#0B57D0;">' +
                '<div class="qa-card-title">' + esc(t('grillLockTitle')) + '</div>' +
                m.activeGrillFrontier
                  .map(
                    (n) =>
                      '<div class="qa-item">' +
                      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">' +
                      '<span class="mono-tag">' + esc(n.id) + '</span>' +
                      '<span style="font-size:11px;color:var(--sf-primary);font-weight:500;">' + esc(n.principle) + '</span>' +
                      '</div>' +
                      '<div style="font-weight:500;">' + esc(n.question) + '</div>' +
                      '<div style="color:var(--sf-success);font-size:11.5px;margin-top:4px;"><strong>' + esc(t('recommended')) + '</strong> ' + esc(n.recommendedOption) + '</div>' +
                      '<div style="color:var(--sf-text-muted);font-size:11.5px;margin-top:2px;"><strong>' + esc(t('alternative')) + '</strong> ' + esc(n.alternativeOption) + '</div>' +
                      '</div>',
                  )
                  .join('') +
                '</div>'
              : '';

          return (
            '<div class="msg msg-' +
            m.role +
            '">' +
            toolsHtml +
            '<div class="msg-bubble">' +
            formatMarkdownLite(m.content) +
            '</div>' +
            qaHtml +
            grillHtml +
            '</div>'
          );
        })
        .join('');
      feed.scrollTop = feed.scrollHeight;

      const lastAssistant = [...session.messages].reverse().find((m) => m.role === 'assistant');
      const suggestedRow = document.getElementById('suggestedRow');
      const replies = (lastAssistant && lastAssistant.suggestedReplies) || [];
      suggestedRow.innerHTML = replies
        .map(
          (r, i) =>
            '<button class="reply-chip" data-idx="' +
            i +
            '" onclick="clickSuggested(' +
            i +
            ')">' +
            esc(r.label) +
            '</button>',
        )
        .join('');
      suggestedRow.dataset.replies = JSON.stringify(replies);
    }

    function clickSuggested(idx) {
      const row = document.getElementById('suggestedRow');
      const replies = JSON.parse(row.dataset.replies || '[]');
      if (replies[idx]) {
        sendMessage(replies[idx].prompt);
      }
    }

    function renderRail() {
      const rail = document.getElementById('stageRail');
      const st = session.state.stageStatuses;
      rail.innerHTML = RAIL_TABS.map((tab) => {
        const active = session.activeView === tab.id ? 'active' : '';
        let dotClass = '';
        if (tab.id === 'signals') {
          dotClass = session.state.signals.length > 0 ? 'approved' : '';
        } else if (tab.id === 'grill') {
          const g = session.state.grill;
          dotClass = g ? (g.draftLocked ? 'draft' : 'approved') : '';
        } else if (tab.id === 'traceability') {
          dotClass = session.traceability.matrix.length > 0 && session.traceability.passed ? 'approved' : '';
        } else {
          dotClass = st[tab.id] === 'approved' ? 'approved' : st[tab.id] === 'in-progress' ? 'draft' : '';
        }
        return (
          '<button class="stage-pill ' +
          active +
          '" onclick="setCanvasTab(\\'' +
          tab.id +
          '\\')">' +
          '<span class="stage-dot ' +
          dotClass +
          '"></span>' +
          '<span>' +
          esc(t(tab.key)) +
          '</span>' +
          '</button>'
        );
      }).join('');

      const tb = document.getElementById('traceBadge');
      const hasMatrix = session.traceability.matrix.length > 0;
      if (!hasMatrix) {
        tb.className = 'status-pill pill-neutral';
        tb.textContent = t('tracePending');
      } else if (session.traceability.passed) {
        tb.className = 'status-pill pill-success';
        tb.textContent = t('tracePass');
      } else {
        tb.className = 'status-pill pill-error';
        tb.textContent = t('traceErr') + session.traceability.errors.length;
      }
    }

    function renderCritiqueStrip(stage) {
      const c = session.state.critiques && session.state.critiques[stage];
      if (!c) return '';
      return (
        '<div class="critique-strip">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<strong style="font-size:12px;color:var(--sf-text-muted);text-transform:uppercase;letter-spacing:0.04em;">Red-Team Critique Board</strong>' +
        '<span class="status-pill pill-success">' +
        esc(c.overallScore) +
        '/10</span>' +
        '</div>' +
        c.findings
          .map(
            (f) =>
              '<div style="font-size:12.5px;display:flex;gap:8px;align-items:flex-start;">' +
              '<span class="status-pill ' +
              (f.severity === 'blocker' ? 'pill-error' : f.severity === 'warning' ? 'pill-warning' : 'pill-primary') +
              '" style="font-size:11px;padding:2px 8px;">' +
              esc(f.persona) +
              '</span>' +
              '<span style="color:var(--sf-text-muted);">' +
              esc(f.issue) +
              '</span></div>',
          )
          .join('') +
        '</div>'
      );
    }

    function renderEmpty(title, subtitle, ctaLabel, ctaPrompt) {
      return (
        '<div class="empty-state">' +
        '<div class="empty-icon">✦</div>' +
        '<h3 style="margin:0;font-size:17px;">' +
        esc(title) +
        '</h3>' +
        '<p style="margin:0;font-size:13px;color:var(--sf-text-muted);">' +
        esc(subtitle) +
        '</p>' +
        '<button class="btn btn-primary" onclick="sendMessage(\\'' +
        esc(ctaPrompt) +
        '\\')">' +
        esc(ctaLabel) +
        '</button>' +
        '</div>'
      );
    }

    function renderCanvas() {
      renderRail();
      const body = document.getElementById('canvasBody');
      const view = session.activeView;
      const s = session.state;

      if (view === 'signals') {
        const ingestFormHtml =
          uiMode === 'dashboard'
            ? '<div class="m3-card"><strong style="font-size:13px;">' + esc(t('addSignal')) + '</strong>' +
              '<div class="grid-2">' +
              '<input id="dashSigAuthor" class="field-input" type="text" placeholder="Customer name / 客户姓名" />' +
              '<input id="dashSigSegment" class="field-input" type="text" placeholder="Role / 角色细分" />' +
              '</div>' +
              '<textarea id="dashSigQuote" class="field-textarea" rows="2" placeholder="Paste customer quote or note / 粘贴客户反馈或访谈记录..."></textarea>' +
              '<div><button class="btn btn-primary" onclick="submitDashboardSignal()">' + esc(t('ingestSignal')) + '</button></div></div>'
            : '';

        if (!s.signals.length) {
          body.innerHTML =
            ingestFormHtml +
            renderEmpty(
              'Start with Customer Signals or a Rough Idea',
              uiMode === 'dashboard'
                ? 'Ingest a customer quote above, or click Load Demo in the top bar to populate FocusFlow.'
                : 'Tell the Q&A Agent on the left what customers are struggling with, or load the bundled FocusFlow greenfield demo.',
              'Load FocusFlow Demo & Run Discovery',
              'Load the FocusFlow demo signals and run customer discovery',
            );
          return;
        }
        body.innerHTML =
          '<div class="section-head"><div><h2>Customer Feedback Signals</h2><p>Grounded source quotes ingested via files, Dashboard, or Q&amp;A chat</p></div><span class="status-pill pill-primary">' +
          s.signals.length +
          ' signals</span></div>' +
          ingestFormHtml +
          s.signals
            .map((sig) => {
              const key = 'signal:' + sig.id;
              if (editingKey === key) {
                return (
                  '<div class="m3-card-elevated" style="display:flex;flex-direction:column;gap:8px;border-color:var(--sf-primary);">' +
                  '<div class="grid-2">' +
                  '<input id="ed-sig-author-' + esc(sig.id) + '" class="field-input" value="' + esc(sig.author || '') + '" placeholder="Author" />' +
                  '<input id="ed-sig-segment-' + esc(sig.id) + '" class="field-input" value="' + esc(sig.segment || '') + '" placeholder="Segment" />' +
                  '</div>' +
                  '<textarea id="ed-sig-content-' + esc(sig.id) + '" class="field-textarea" rows="3">' + esc(sig.content) + '</textarea>' +
                  '<div style="display:flex;gap:8px;">' +
                  '<button class="btn btn-primary" onclick="saveInlineEdit(\\'signal\\', \\'' + esc(sig.id) + '\\')">Save</button>' +
                  '<button class="btn btn-outlined" onclick="cancelInlineEdit()">Cancel</button>' +
                  '</div></div>'
                );
              }
              return (
                '<div class="m3-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><div style="display:flex;align-items:center;gap:8px;"><span class="mono-tag">' +
                esc(sig.id) +
                '</span><strong>' +
                esc(sig.author || 'Customer') +
                '</strong><span style="font-size:12px;color:var(--sf-text-muted);">' +
                esc(sig.segment || sig.sourceType) +
                '</span></div><div style="display:flex;align-items:center;gap:8px;"><span style="font-size:11.5px;font-family:var(--sf-font-mono);color:var(--sf-text-subtle);">' +
                esc(sig.sourceFile) +
                '</span><button class="btn btn-outlined" style="padding:3px 9px;font-size:11px;" onclick="startInlineEdit(\\'' + esc(key) + '\\')">' + esc(t('edit')) + '</button></div></div><div style="font-size:13px;">"' +
                esc(sig.content) +
                '"</div></div>'
              );
            })
            .join('');
        return;
      }

      if (view === 'discovery') {
        if (!s.discovery) {
          body.innerHTML = renderEmpty(
            'Discovery Insights Not Generated Yet',
            'Ask the Q&A Agent to synthesize your customer signals into Jobs-to-be-Done insights.',
            'Run Customer Discovery',
            'Proceed and run Customer Discovery',
          );
          return;
        }
        body.innerHTML =
          '<div class="section-head"><div><h2>Customer Discovery Insights</h2><p>' +
          esc(s.discovery.productContextSummary) +
          '</p></div><span class="status-pill ' +
          (s.stageStatuses.discovery === 'approved' ? 'pill-success' : 'pill-warning') +
          '">' +
          esc(s.stageStatuses.discovery) +
          '</span></div>' +
          renderCritiqueStrip('discovery') +
          s.discovery.insights
            .map((ins) => {
              const key = 'insight:' + ins.id;
              if (editingKey === key) {
                return (
                  '<div class="m3-card-elevated" style="display:flex;flex-direction:column;gap:8px;border-color:var(--sf-primary);">' +
                  '<div class="grid-2">' +
                  '<input id="ed-ins-title-' + esc(ins.id) + '" class="field-input" value="' + esc(ins.title) + '" />' +
                  '<select id="ed-ins-sev-' + esc(ins.id) + '" class="field-input">' +
                  ['critical', 'high', 'medium', 'low'].map((sv) => '<option value="' + sv + '"' + (ins.severity === sv ? ' selected' : '') + '>' + sv + '</option>').join('') +
                  '</select></div>' +
                  '<textarea id="ed-ins-jtbd-' + esc(ins.id) + '" class="field-textarea" rows="2">' + esc(ins.jobToBeDone) + '</textarea>' +
                  '<div style="display:flex;gap:8px;">' +
                  '<button class="btn btn-primary" onclick="saveInlineEdit(\\'insight\\', \\'' + esc(ins.id) + '\\')">Save</button>' +
                  '<button class="btn btn-outlined" onclick="cancelInlineEdit()">Cancel</button>' +
                  '</div></div>'
                );
              }
              return (
                '<div class="m3-card-elevated" style="display:flex;flex-direction:column;gap:8px;"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><div style="display:flex;align-items:center;gap:8px;"><span class="mono-tag">' +
                esc(ins.id) +
                '</span><strong>' +
                esc(ins.title) +
                '</strong></div><div style="display:flex;align-items:center;gap:6px;"><span class="status-pill ' +
                (ins.severity === 'critical' ? 'pill-error' : 'pill-warning') +
                '">' +
                esc(ins.severity) +
                ' · ' +
                Math.round(ins.confidence * 100) +
                '%</span><button class="btn btn-outlined" style="padding:3px 9px;font-size:11px;" onclick="startInlineEdit(\\'' + esc(key) + '\\')">' + esc(t('edit')) + '</button></div></div><div style="font-size:13px;color:var(--sf-text-muted);"><strong>JTBD:</strong> ' +
                esc(ins.jobToBeDone) +
                '</div><div style="font-size:12.5px;border-left:3px solid var(--sf-primary);padding-left:10px;color:var(--sf-text-muted);font-style:italic;">' +
                esc(ins.evidenceQuotes[0] || '') +
                '</div><div style="font-size:12px;color:var(--sf-text-subtle);">Signals: ' +
                ins.signalIds.map((id) => '<span class="mono-tag" style="margin-right:4px;">' + esc(id) + '</span>').join('') +
                '</div></div>'
              );
            })
            .join('');
        return;
      }

      if (view === 'requirements') {
        if (!s.requirements) {
          body.innerHTML = renderEmpty(
            'Requirements Not Generated Yet',
            'Approve Discovery in the Q&A chat to generate RICE-scored requirements and acceptance criteria.',
            'Approve Discovery → Requirements',
            'Approve Discovery and generate prioritized Requirements',
          );
          return;
        }
        body.innerHTML =
          '<div class="section-head"><div><h2>Prioritized Requirements</h2><p>' +
          esc(s.requirements.scopeSummary) +
          '</p></div><span class="status-pill ' +
          (s.stageStatuses.requirements === 'approved' ? 'pill-success' : 'pill-warning') +
          '">' +
          esc(s.stageStatuses.requirements) +
          '</span></div>' +
          renderCritiqueStrip('requirements') +
          '<div class="table-wrap"><table><thead><tr><th>ID</th><th>Requirement</th><th>Priority</th><th>RICE</th><th>Action</th></tr></thead><tbody>' +
          s.requirements.requirements
            .map((r) => {
              const key = 'requirement:' + r.id;
              if (editingKey === key) {
                return (
                  '<tr><td colspan="5" style="background:#EDF3FE;"><div style="display:flex;flex-direction:column;gap:8px;">' +
                  '<div class="grid-2">' +
                  '<input id="ed-req-title-' + esc(r.id) + '" class="field-input" value="' + esc(r.title) + '" />' +
                  '<select id="ed-req-prio-' + esc(r.id) + '" class="field-input">' +
                  ['must-have', 'should-have', 'could-have', 'wont-have'].map((pr) => '<option value="' + pr + '"' + (r.priority === pr ? ' selected' : '') + '>' + pr + '</option>').join('') +
                  '</select></div>' +
                  '<textarea id="ed-req-desc-' + esc(r.id) + '" class="field-textarea" rows="2">' + esc(r.description) + '</textarea>' +
                  '<div style="display:flex;gap:8px;">' +
                  '<button class="btn btn-primary" onclick="saveInlineEdit(\\'requirement\\', \\'' + esc(r.id) + '\\')">Save &amp; Re-run /unslop</button>' +
                  '<button class="btn btn-outlined" onclick="cancelInlineEdit()">Cancel</button>' +
                  '</div></div></td></tr>'
                );
              }
              return (
                '<tr><td><span class="mono-tag">' +
                esc(r.id) +
                '</span></td><td><strong>' +
                esc(r.title) +
                '</strong><div style="color:var(--sf-text-muted);font-size:12px;margin-top:2px;">' +
                esc(r.description) +
                '</div></td><td><span class="status-pill ' +
                (r.priority === 'must-have' ? 'pill-primary' : 'pill-warning') +
                '">' +
                esc(r.priority) +
                '</span></td><td><strong>' +
                esc(r.rice.score) +
                '</strong></td><td><button class="btn btn-outlined" style="padding:3px 9px;font-size:11px;" onclick="startInlineEdit(\\'' + esc(key) + '\\')">' + esc(t('edit')) + '</button></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>' +
          '<div class="m3-card"><strong style="font-size:12.5px;">Explicit Non-Goals</strong><ul style="margin:0;padding-left:18px;font-size:12.5px;color:var(--sf-text-muted);">' +
          s.requirements.explicitNonGoals.map((ng) => '<li>' + esc(ng) + '</li>').join('') +
          '</ul></div>';
        return;
      }

      if (view === 'grill') {
        const g = s.grill;
        const audit = session.unslop;
        if (!g) {
          body.innerHTML = renderEmpty(
            'Grill-Stack Requirements Clarification (grill-me + pstack)',
            'Once Requirements are drafted, start Grill-Stack Mode to walk a dependency-ordered Decision Tree (Premise → Scope → Edge Cases → Empirical Verification) and run /unslop before unlocking the PRD.',
            s.requirements ? 'Start Grill-Stack Session' : 'Load FocusFlow Demo First',
            s.requirements
              ? 'Approve Requirements and start Grill-Stack clarification before PRD'
              : 'Load the FocusFlow demo signals and run customer discovery',
          );
          return;
        }

        const settled = new Set(g.decisions.filter((d) => d.status !== 'open').map((d) => d.id));
        const frontierIds = new Set(
          g.decisions
            .filter((d) => d.status === 'open' && d.dependsOn.every((dep) => settled.has(dep)))
            .slice(0, 2)
            .map((d) => d.id),
        );
        const doneCount = g.decisions.filter((d) => d.status !== 'open').length;

        body.innerHTML =
          '<div class="section-head">' +
          '<div>' +
          '<h2>Grill-Stack Decision Tree &amp; /unslop Gate</h2>' +
          '<p>Playbook: <strong>' + esc(g.playbook) + '</strong> — ' + esc(g.playbookReason) + '</p>' +
          '</div>' +
          '<span class="status-pill ' + (g.draftLocked ? 'pill-warning' : 'pill-success') + '">' +
          (g.draftLocked ? '🔒 PRD Locked · ' + doneCount + '/' + g.decisions.length : '🔓 Unlocked · ' + doneCount + '/' + g.decisions.length) +
          '</span>' +
          '</div>' +
          '<div class="m3-card" style="gap:6px;">' +
          '<div style="display:flex;justify-content:space-between;font-size:12px;">' +
          '<strong>Decision-Tree Clarification Progress</strong>' +
          '<span style="font-family:var(--sf-font-mono);color:var(--sf-primary);">' + Math.round((doneCount / Math.max(1, g.decisions.length)) * 100) + '% settled</span>' +
          '</div>' +
          '<div class="cov-track"><div class="cov-fill" style="width:' + Math.round((doneCount / Math.max(1, g.decisions.length)) * 100) + '%;background:' + (g.draftLocked ? 'var(--sf-primary)' : 'var(--sf-success)') + ';"></div></div>' +
          '</div>' +
          g.decisions
            .map((d) => {
              const isFrontier = frontierIds.has(d.id);
              const pillCls =
                d.status === 'resolved'
                  ? 'pill-success'
                  : d.status === 'deferred'
                    ? 'pill-neutral'
                    : isFrontier
                      ? 'pill-primary'
                      : 'pill-warning';
              const pillLabel =
                d.status === 'resolved'
                  ? '✓ Resolved'
                  : d.status === 'deferred'
                    ? 'Deferred to v2'
                    : isFrontier
                      ? '▶ Active Frontier'
                      : '⏳ Blocked on ' + d.dependsOn.join(', ');

              const actionsHtml = isFrontier
                ? '<div style="display:flex;flex-direction:column;gap:8px;padding-top:4px;">' +
                  '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
                  '<button class="btn btn-primary" onclick="answerGrillNode(\\'' + esc(d.id) + '\\', \\'recommended\\')">' + esc(t('acceptRec')) + '</button>' +
                  '<button class="btn btn-outlined" onclick="answerGrillNode(\\'' + esc(d.id) + '\\', \\'alternative\\')">' + esc(t('useAlt')) + '</button>' +
                  '<button class="btn btn-outlined" onclick="answerGrillNode(\\'' + esc(d.id) + '\\', \\'defer\\')">' + esc(t('deferV2')) + '</button>' +
                  '</div>' +
                  '<div style="display:flex;gap:8px;">' +
                  '<input id="grill-custom-' + esc(d.id) + '" class="field-input" type="text" placeholder="' + esc(d.id) + '..." />' +
                  '<button class="btn btn-tonal" style="flex-shrink:0;" onclick="submitCustomGrillAnswer(\\'' + esc(d.id) + '\\')">' + esc(t('saveCustom')) + '</button>' +
                  '</div></div>'
                : '';

              return (
                '<div class="m3-card-elevated" style="display:flex;flex-direction:column;gap:8px;' +
                (isFrontier ? 'border-color:var(--sf-primary);box-shadow:var(--sf-shadow-2);' : '') +
                '">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
                '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
                '<span class="mono-tag">' + esc(d.id) + '</span>' +
                '<span class="status-pill pill-neutral" style="font-size:11px;">' + esc(d.branch) + '</span>' +
                '<span style="font-size:12px;color:var(--sf-primary);font-weight:500;">' + esc(d.principle) + '</span>' +
                '</div>' +
                '<span class="status-pill ' + pillCls + '">' + esc(pillLabel) + '</span>' +
                '</div>' +
                '<strong style="font-size:13.5px;">' + esc(d.question) + '</strong>' +
                '<div style="font-size:12px;color:var(--sf-text-muted);"><em>Why it matters:</em> ' + esc(d.rationale) + '</div>' +
                '<div class="grid-2" style="font-size:12px;">' +
                '<div class="m3-card" style="padding:10px;gap:4px;"><strong style="color:var(--sf-success);">Recommended Default</strong><div style="color:var(--sf-text-muted);">' + esc(d.recommendedOption) + '</div></div>' +
                '<div class="m3-card" style="padding:10px;gap:4px;"><strong style="color:var(--sf-text-muted);">Alternative</strong><div style="color:var(--sf-text-muted);">' + esc(d.alternativeOption) + '</div></div>' +
                '</div>' +
                (d.chosenAnswer
                  ? '<div style="font-size:12.5px;background:var(--sf-success-bg);color:var(--sf-success);padding:8px 10px;border-radius:10px;"><strong>PM Decision:</strong> ' + esc(d.chosenAnswer) + '</div>'
                  : actionsHtml) +
                '</div>'
              );
            })
            .join('') +
          (audit && audit.readinessChecks && audit.readinessChecks.length
            ? '<div class="m3-card">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
              '<strong style="font-size:13px;">Ready-for-Dev &amp; /unslop Audit (pstack)</strong>' +
              '<div style="display:flex;align-items:center;gap:8px;">' +
              '<span class="status-pill ' + (audit.readyForDev ? 'pill-success' : 'pill-warning') + '">' + esc(audit.score) + '% · ' + (audit.readyForDev ? 'READY' : 'IN PROGRESS') + '</span>' +
              '<button class="btn btn-outlined" onclick="performDashboardAction({ type: \\'unslop\\' })">Re-run Audit</button>' +
              '</div></div>' +
              audit.readinessChecks
                .map(
                  (c) =>
                    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;font-size:12.5px;padding:6px 0;border-bottom:1px solid var(--sf-border);">' +
                    '<div><strong>' + (c.passed ? '✓ ' : '✗ ') + esc(c.label) + '</strong> <span style="color:var(--sf-text-subtle);font-size:11.5px;">(' + esc(c.principle) + ')</span><div style="color:var(--sf-text-muted);font-size:12px;">' + esc(c.detail) + '</div></div>' +
                    '<span class="status-pill ' + (c.passed ? 'pill-success' : 'pill-warning') + '" style="font-size:11px;">' + (c.passed ? 'PASS' : 'OPEN') + '</span>' +
                    '</div>',
                )
                .join('') +
              '</div>'
            : '');
        return;
      }

      if (view === 'prd') {
        if (!s.prd) {
          body.innerHTML = renderEmpty(
            'PRD Awaits Clarifying Q&A',
            'Approve Requirements in the Q&A chat so the agent can ask 2 quick scope questions and draft your PRD.',
            'Start PRD Clarifying Q&A',
            'Approve Requirements and ask me clarifying questions for the PRD',
          );
          return;
        }
        const prdSummaryCard =
          editingKey === 'prd:main'
            ? '<div class="m3-card-elevated" style="display:flex;flex-direction:column;gap:8px;border-color:var(--sf-primary);">' +
              '<input id="ed-prd-tagline" class="field-input" value="' + esc(s.prd.tagline) + '" placeholder="Tagline" />' +
              '<textarea id="ed-prd-summary" class="field-textarea" rows="3">' + esc(s.prd.executiveSummary) + '</textarea>' +
              '<div style="display:flex;gap:8px;">' +
              '<button class="btn btn-primary" onclick="saveInlineEdit(\\'prd\\', \\'main\\')">Save &amp; Sync</button>' +
              '<button class="btn btn-outlined" onclick="cancelInlineEdit()">Cancel</button>' +
              '</div></div>'
            : '<div class="m3-card"><div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-size:13px;">Executive Summary</strong><button class="btn btn-outlined" style="padding:3px 9px;font-size:11px;" onclick="startInlineEdit(\\'prd:main\\')">' + esc(t('edit')) + '</button></div><div style="font-size:13px;color:var(--sf-text-muted);">' +
              esc(s.prd.executiveSummary) +
              '</div></div>';

        body.innerHTML =
          '<div class="section-head"><div><h2>PRD — ' +
          esc(s.prd.productName) +
          '</h2><p>' +
          esc(s.prd.tagline) +
          '</p></div><span class="status-pill ' +
          (s.stageStatuses.prd === 'approved' ? 'pill-success' : 'pill-warning') +
          '">' +
          esc(s.stageStatuses.prd) +
          '</span></div>' +
          renderCritiqueStrip('prd') +
          prdSummaryCard +
          '<div class="grid-3">' +
          s.prd.successMetrics
            .map(
              (m) =>
                '<div class="m3-card-elevated"><div style="font-size:11px;font-weight:600;text-transform:uppercase;color:var(--sf-primary);">' +
                esc(m.type) +
                '</div><div style="font-size:14px;font-weight:600;margin-top:4px;">' +
                esc(m.target) +
                '</div><div style="font-size:12px;color:var(--sf-text-muted);margin-top:2px;">' +
                esc(m.name) +
                '</div></div>',
            )
            .join('') +
          '</div>' +
          '<div class="m3-card"><strong style="font-size:13px;">Core User Flow</strong>' +
          '<svg viewBox="0 0 680 140" style="width:100%;height:auto;" role="img" aria-label="PRD User Flow">' +
          '<defs><marker id="a1" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9z" fill="#5E5E5E"/></marker></defs>' +
          '<rect x="8" y="18" width="132" height="42" rx="12" fill="#FFFFFF" stroke="#0B57D0" stroke-width="1.5"/><text x="74" y="43" text-anchor="middle" fill="#1F1F1F" font-size="11.5" font-weight="600">Calendar Block</text>' +
          '<line x1="140" y1="39" x2="176" y2="39" stroke="#5E5E5E" stroke-width="1.5" marker-end="url(#a1)"/>' +
          '<rect x="178" y="18" width="136" height="42" rx="12" fill="#FFFFFF" stroke="#C4C7C5" stroke-width="1.5"/><text x="246" y="43" text-anchor="middle" fill="#1F1F1F" font-size="11.5">Sync Slack DND</text>' +
          '<line x1="314" y1="39" x2="352" y2="39" stroke="#5E5E5E" stroke-width="1.5" marker-end="url(#a1)"/>' +
          '<rect x="354" y="18" width="136" height="42" rx="12" fill="#FEF7E0" stroke="#B06000" stroke-width="1.5"/><text x="422" y="43" text-anchor="middle" fill="#1F1F1F" font-size="11.5">Urgent Override?</text>' +
          '<line x1="490" y1="39" x2="528" y2="39" stroke="#5E5E5E" stroke-width="1.5" marker-end="url(#a1)"/>' +
          '<rect x="530" y="18" width="138" height="42" rx="12" fill="#FCE8E6" stroke="#B3261E" stroke-width="1.5"/><text x="599" y="43" text-anchor="middle" fill="#B3261E" font-size="11.5" font-weight="600">Immediate Ping</text>' +
          '<line x1="422" y1="60" x2="422" y2="88" stroke="#5E5E5E" stroke-width="1.5" marker-end="url(#a1)"/>' +
          '<rect x="342" y="90" width="160" height="38" rx="12" fill="#E6F4EA" stroke="#137333" stroke-width="1.5"/><text x="422" y="113" text-anchor="middle" fill="#137333" font-size="11.5" font-weight="600">Queue Digest (24h)</text>' +
          '</svg></div>' +
          (s.prdAnswers.length
            ? '<div class="m3-card"><strong style="font-size:13px;">Recorded PM Q&amp;A Decisions</strong>' +
              s.prdAnswers
                .map(
                  (qa) =>
                    '<div style="font-size:12.5px;"><strong>' +
                    esc(qa.questionId) +
                    ':</strong> ' +
                    esc(qa.question) +
                    '<div style="color:var(--sf-primary);margin-top:2px;">→ ' +
                    esc(qa.answer) +
                    '</div></div>',
                )
                .join('') +
              '</div>'
            : '');
        return;
      }

      if (view === 'sdd') {
        if (!s.sdd) {
          body.innerHTML = renderEmpty(
            'Software Design Document Not Ready Yet',
            'Approve the PRD in the Q&A chat to answer technical tradeoff questions and generate the SDD.',
            'Approve PRD → SDD Q&A',
            'Approve PRD and ask technical questions before designing the SDD',
          );
          return;
        }
        const sddOverviewCard =
          editingKey === 'sdd:main'
            ? '<div class="m3-card-elevated" style="display:flex;flex-direction:column;gap:8px;border-color:var(--sf-primary);">' +
              '<textarea id="ed-sdd-overview" class="field-textarea" rows="3">' + esc(s.sdd.systemOverview) + '</textarea>' +
              '<div style="display:flex;gap:8px;">' +
              '<button class="btn btn-primary" onclick="saveInlineEdit(\\'sdd\\', \\'main\\')">Save &amp; Sync</button>' +
              '<button class="btn btn-outlined" onclick="cancelInlineEdit()">Cancel</button>' +
              '</div></div>'
            : '<div class="m3-card"><div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-size:13px;">System Overview</strong><button class="btn btn-outlined" style="padding:3px 9px;font-size:11px;" onclick="startInlineEdit(\\'sdd:main\\')">' + esc(t('edit')) + '</button></div><div style="font-size:13px;color:var(--sf-text-muted);">' +
              esc(s.sdd.systemOverview) +
              '</div></div>';

        body.innerHTML =
          '<div class="section-head"><div><h2>Software Design Document (SDD)</h2><p>Architecture, Components, ADRs, API Contracts &amp; Data Models</p></div><span class="status-pill ' +
          (s.stageStatuses.sdd === 'approved' ? 'pill-success' : 'pill-warning') +
          '">' +
          esc(s.stageStatuses.sdd) +
          '</span></div>' +
          renderCritiqueStrip('sdd') +
          sddOverviewCard +
          '<div class="m3-card"><strong style="font-size:13px;">System Architecture</strong>' +
          '<svg viewBox="0 0 680 170" style="width:100%;height:auto;" role="img" aria-label="SDD System Architecture">' +
          '<defs><marker id="a2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9z" fill="#5E5E5E"/></marker></defs>' +
          '<rect x="10" y="14" width="138" height="36" rx="10" fill="#FFFFFF" stroke="#C4C7C5" stroke-width="1.5"/><text x="79" y="36" text-anchor="middle" fill="#1F1F1F" font-size="11.5">Next.js Web App</text>' +
          '<rect x="10" y="66" width="138" height="36" rx="10" fill="#FFFFFF" stroke="#C4C7C5" stroke-width="1.5"/><text x="79" y="88" text-anchor="middle" fill="#1F1F1F" font-size="11.5">Google Calendar</text>' +
          '<rect x="10" y="118" width="138" height="36" rx="10" fill="#FFFFFF" stroke="#C4C7C5" stroke-width="1.5"/><text x="79" y="140" text-anchor="middle" fill="#1F1F1F" font-size="11.5">Slack Events API</text>' +
          '<line x1="148" y1="32" x2="212" y2="76" stroke="#5E5E5E" stroke-width="1.5" marker-end="url(#a2)"/>' +
          '<line x1="148" y1="84" x2="212" y2="84" stroke="#5E5E5E" stroke-width="1.5" marker-end="url(#a2)"/>' +
          '<line x1="148" y1="136" x2="212" y2="92" stroke="#5E5E5E" stroke-width="1.5" marker-end="url(#a2)"/>' +
          '<rect x="214" y="56" width="152" height="56" rx="12" fill="#D3E3FD" stroke="#0B57D0" stroke-width="1.8"/><text x="290" y="80" text-anchor="middle" fill="#041E49" font-size="12" font-weight="600">FocusFlow API</text><text x="290" y="96" text-anchor="middle" fill="#041E49" font-size="10.5">Fastify · TypeScript</text>' +
          '<line x1="366" y1="74" x2="432" y2="42" stroke="#5E5E5E" stroke-width="1.5" marker-end="url(#a2)"/>' +
          '<line x1="366" y1="96" x2="432" y2="128" stroke="#5E5E5E" stroke-width="1.5" marker-end="url(#a2)"/>' +
          '<rect x="434" y="18" width="234" height="46" rx="12" fill="#E6F4EA" stroke="#137333" stroke-width="1.5"/><text x="551" y="38" text-anchor="middle" fill="#137333" font-size="11.5" font-weight="600">PostgreSQL 16 (Drizzle)</text><text x="551" y="53" text-anchor="middle" fill="#1F1F1F" font-size="10">AES-256-GCM Tokens &amp; Rollups</text>' +
          '<rect x="434" y="106" width="234" height="46" rx="12" fill="#FEF7E0" stroke="#B06000" stroke-width="1.5"/><text x="551" y="126" text-anchor="middle" fill="#B06000" font-size="11.5" font-weight="600">Redis 7 / BullMQ Worker</text><text x="551" y="141" text-anchor="middle" fill="#1F1F1F" font-size="10">Delayed Sync Jobs &amp; 24h TTL</text>' +
          '</svg></div>' +
          '<div class="grid-2">' +
          s.sdd.components
            .map(
              (c) =>
                '<div class="m3-card-elevated" style="display:flex;flex-direction:column;gap:6px;"><div style="display:flex;justify-content:space-between;align-items:center;"><span class="mono-tag">' +
                esc(c.id) +
                '</span><span style="font-family:var(--sf-font-mono);font-size:11px;color:var(--sf-text-subtle);">' +
                esc(c.requirementIds.join(', ')) +
                '</span></div><strong>' +
                esc(c.name) +
                '</strong><div style="font-size:12.5px;color:var(--sf-text-muted);">' +
                esc(c.responsibility) +
                '</div></div>',
            )
            .join('') +
          '</div>' +
          '<div class="m3-card"><strong style="font-size:13px;">Architecture Decision Records (ADRs)</strong>' +
          s.sdd.adrs
            .map(
              (a) =>
                '<div style="font-size:12.5px;"><span class="mono-tag" style="margin-right:6px;">' +
                esc(a.id) +
                '</span><strong>' +
                esc(a.title) +
                '</strong><div style="color:var(--sf-text-muted);margin-top:3px;">' +
                esc(a.decision) +
                '</div></div>',
            )
            .join('') +
          '</div>' +
          '<div class="grid-2">' +
          s.sdd.apiContracts
            .map(
              (api) =>
                '<div class="m3-card" style="padding:10px 12px;"><div style="display:flex;justify-content:space-between;font-family:var(--sf-font-mono);font-size:12px;"><span><strong style="color:var(--sf-primary);">' +
                esc(api.method) +
                '</strong> ' +
                esc(api.path) +
                '</span><span style="color:var(--sf-text-subtle);">' +
                esc(api.id) +
                '</span></div></div>',
            )
            .join('') +
          '</div>';
        return;
      }

      if (view === 'tasks') {
        if (!s.tasks) {
          body.innerHTML = renderEmpty(
            'Implementation Tasks Not Decomposed Yet',
            'Approve the SDD in the Q&A chat to generate vertical-slice Coding-Agent Tasks and GitHub Issues.',
            'Approve SDD → Coding-Agent Tasks',
            'Approve SDD and decompose into Coding-Agent Tasks',
          );
          return;
        }
        body.innerHTML =
          '<div class="section-head"><div><h2>Coding-Agent Implementation Tasks</h2><p>' +
          esc(s.tasks.executionStrategy) +
          '</p></div><button class="btn btn-tonal" onclick="openExportModal()">Export Pack</button></div>' +
          renderCritiqueStrip('tasks') +
          s.tasks.tasks
            .map((t, idx) => {
              const key = 'task:' + t.id;
              if (editingKey === key) {
                return (
                  '<div class="m3-card-elevated" style="display:flex;flex-direction:column;gap:8px;border-color:var(--sf-primary);">' +
                  '<input id="ed-task-title-' + esc(t.id) + '" class="field-input" value="' + esc(t.title) + '" />' +
                  '<textarea id="ed-task-prompt-' + esc(t.id) + '" class="field-textarea" rows="3">' + esc(t.codingAgentPrompt) + '</textarea>' +
                  '<div style="display:flex;gap:8px;">' +
                  '<button class="btn btn-primary" onclick="saveInlineEdit(\\'task\\', \\'' + esc(t.id) + '\\')">Save</button>' +
                  '<button class="btn btn-outlined" onclick="cancelInlineEdit()">Cancel</button>' +
                  '</div></div>'
                );
              }
              return (
                '<div class="m3-card-elevated" style="display:flex;flex-direction:column;gap:8px;"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><div style="display:flex;align-items:center;gap:8px;"><span class="mono-tag">' +
                esc(t.id) +
                '</span><strong>' +
                esc(t.title) +
                '</strong></div><div style="display:flex;align-items:center;gap:6px;"><span class="status-pill pill-primary">' +
                esc(t.category) +
                ' · ' +
                esc(t.effort) +
                '</span><button class="btn btn-outlined" style="padding:3px 9px;font-size:11px;" onclick="startInlineEdit(\\'' + esc(key) + '\\')">' + esc(t('edit')) + '</button></div></div><div style="font-size:12px;font-family:var(--sf-font-mono);color:var(--sf-text-muted);">Depends: ' +
                esc(t.dependsOn.join(', ') || 'None') +
                ' · Reqs: ' +
                esc(t.requirementIds.join(', ')) +
                ' · Comps: ' +
                esc(t.componentIds.join(', ')) +
                '</div><div style="background:var(--sf-surface-low);border:1px solid var(--sf-border);border-radius:10px;padding:10px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;"><code style="font-family:var(--sf-font-mono);font-size:12px;color:var(--sf-text);">' +
                esc(t.codingAgentPrompt) +
                '</code><button class="btn btn-outlined" style="flex-shrink:0;" onclick="copyTask(' +
                idx +
                ', this)">Copy</button></div></div>'
              );
            })
            .join('');
        return;
      }

      if (view === 'traceability') {
        const rep = session.traceability;
        if (!rep.matrix.length) {
          body.innerHTML = renderEmpty(
            'Traceability Matrix Builds Automatically',
            'As the agent generates Insights, Requirements, PRD, SDD, and Tasks, every link is deterministically verified here.',
            'Run FocusFlow Demo',
            'Load the FocusFlow demo signals and run customer discovery',
          );
          return;
        }
        const selectedRow = rep.matrix.find((r) => r.requirementId === selectedReqId);
        body.innerHTML =
          '<div class="section-head"><div><h2>Deterministic Traceability Matrix</h2><p>Zero-LLM graph verification across every artifact ID — click any row for impact analysis</p></div><span class="status-pill ' +
          (rep.passed ? 'pill-success' : 'pill-error') +
          '">' +
          (rep.passed ? 'PASSED · 0 ERRORS' : rep.errors.length + ' ERROR(S)') +
          '</span></div>' +
          '<div class="grid-3">' +
          [
            ['Signals → Insights', rep.coverage.signalsReferencedByInsights],
            ['Insights → Reqs', rep.coverage.insightsCoveredByRequirements],
            ['PRD → SDD', rep.coverage.prdRequirementsCoveredBySdd],
          ]
            .map(
              ([lbl, pct]) =>
                '<div class="m3-card-elevated"><div style="font-size:12px;color:var(--sf-text-muted);">' +
                esc(lbl) +
                '</div><div style="font-size:20px;font-weight:700;color:var(--sf-success);margin-top:4px;">' +
                esc(pct) +
                '%</div></div>',
            )
            .join('') +
          '</div>' +
          '<div class="table-wrap"><table><thead><tr><th>Req</th><th>Signals</th><th>Insights</th><th>PRD</th><th>Components</th><th>APIs / Models</th><th>Tasks</th></tr></thead><tbody>' +
          rep.matrix
            .map(
              (row) =>
                '<tr class="clickable ' +
                (selectedReqId === row.requirementId ? 'selected' : '') +
                '" onclick="selectReqImpact(\\'' +
                esc(row.requirementId) +
                '\\')"><td><span class="mono-tag">' +
                esc(row.requirementId) +
                '</span></td><td style="font-family:var(--sf-font-mono);font-size:11.5px;">' +
                esc(row.signalIds.join(', ') || '—') +
                '</td><td style="font-family:var(--sf-font-mono);font-size:11.5px;">' +
                esc(row.insightIds.join(', ') || '—') +
                '</td><td style="color:var(--sf-success);font-weight:600;">' +
                (row.inPrd ? '✓ Yes' : '—') +
                '</td><td style="font-family:var(--sf-font-mono);font-size:11.5px;">' +
                esc(row.componentIds.join(', ') || '—') +
                '</td><td style="font-family:var(--sf-font-mono);font-size:11.5px;">' +
                esc([...row.apiIds, ...row.modelIds].join(', ') || '—') +
                '</td><td style="font-family:var(--sf-font-mono);font-size:11.5px;font-weight:600;">' +
                esc(row.taskIds.join(', ') || '—') +
                '</td></tr>',
            )
            .join('') +
          '</tbody></table></div>' +
          (selectedRow
            ? '<div class="m3-card" style="border-color:var(--sf-primary);"><strong>Impact Analysis for ' +
              esc(selectedRow.requirementId) +
              ': ' +
              esc(selectedRow.title) +
              '</strong><div style="font-size:12.5px;color:var(--sf-text-muted);">Changing this requirement impacts downstream artifacts: <code>' +
              esc([...selectedRow.componentIds, ...selectedRow.apiIds, ...selectedRow.modelIds, ...selectedRow.taskIds].join(' → ') || 'None yet') +
              '</code></div></div>'
            : '');
      }
    }

    function selectReqImpact(reqId) {
      selectedReqId = selectedReqId === reqId ? null : reqId;
      renderCanvas();
    }

    function copyTask(idx, btn) {
      const t = session.state.tasks && session.state.tasks.tasks[idx];
      if (!t) return;
      navigator.clipboard?.writeText(t.codingAgentPrompt).catch(() => {});
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Copy'; }, 1200);
    }

    async function openExportModal() {
      if (STANDALONE_MODE) {
        exportCache = buildStandaloneExport();
      } else {
        const res = await fetch('/api/export');
        exportCache = await res.json();
      }
      document.getElementById('exportModal').classList.add('open');
      switchExportMode(exportMode);
    }

    function closeExportModal() {
      document.getElementById('exportModal').classList.remove('open');
    }

    function switchExportMode(mode) {
      exportMode = mode;
      document.getElementById('expBtnHandoff').className = mode === 'handoff' ? 'btn btn-tonal' : 'btn btn-outlined';
      document.getElementById('expBtnIssues').className = mode === 'issues' ? 'btn btn-tonal' : 'btn btn-outlined';
      document.getElementById('exportPre').textContent =
        mode === 'handoff' ? exportCache.handoffMarkdown : exportCache.githubIssuesJson;
    }

    function copyExportText() {
      const txt = document.getElementById('exportPre').textContent;
      navigator.clipboard?.writeText(txt).catch(() => {});
      const btn = document.getElementById('copyExportBtn');
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = 'Copy to Clipboard'; }, 1200);
    }

    async function performDashboardAction(action) {
      if (isBusy) return;
      setBusy(true, 'Updating...');
      try {
        if (STANDALONE_MODE) {
          await new Promise((r) => setTimeout(r, 220));
          runStandaloneAction(action);
        } else {
          const res = await fetch('/api/action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(action),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Action failed');
          session.state = data.state;
          session.traceability = data.traceability;
          if (data.unslop) session.unslop = data.unslop;
          session.activeView = data.activeView;
          session.messages.push(data.message);
        }
      } catch (err) {
        session.messages.push({
          id: 'act-err-' + Date.now(),
          role: 'assistant',
          content: 'Error: ' + (err && err.message ? err.message : String(err)),
          timestamp: new Date().toISOString(),
        });
      } finally {
        setBusy(false, 'Ready');
        renderAll();
      }
    }

    function submitDashboardSignal() {
      const contentEl = document.getElementById('dashSigQuote');
      const authorEl = document.getElementById('dashSigAuthor');
      const segmentEl = document.getElementById('dashSigSegment');
      const content = contentEl ? contentEl.value.trim() : '';
      if (!content) {
        contentEl && contentEl.focus();
        return;
      }
      performDashboardAction({
        type: 'ingest',
        content,
        author: authorEl ? authorEl.value.trim() : '',
        segment: segmentEl ? segmentEl.value.trim() : '',
      });
    }

    function submitDashboardRevision(stage) {
      const el = document.getElementById('dashFeedbackInput');
      const feedback = el ? el.value.trim() : '';
      if (!feedback) {
        el && el.focus();
        return;
      }
      performDashboardAction({ type: 'revise', stage, feedback });
    }

    function answerGrillNode(decisionId, mode) {
      const g = session.state.grill;
      if (!g) return;
      const node = g.decisions.find((d) => d.id === decisionId);
      if (!node) return;
      const answer =
        mode === 'alternative'
          ? node.alternativeOption
          : mode === 'defer'
            ? 'Deferred to v2: ' + node.alternativeOption
            : node.recommendedOption;
      performDashboardAction({
        type: 'answer_grill',
        answers: [{ decisionId, answer, defer: mode === 'defer' }],
      });
    }

    function renderDashboardChrome() {
      const s = session.state;
      const st = s.stageStatuses;
      const approvedCount = Object.values(st).filter((v) => v === 'approved').length;
      const progEl = document.getElementById('dashProgressCount');
      if (progEl) progEl.textContent = approvedCount + '/5 ' + t('approvedWord');

      const stepper = document.getElementById('dashStepper');
      if (stepper) {
        const g = s.grill;
        const grillBadge = g
          ? g.draftLocked
            ? '🔒 ' + g.decisions.filter((d) => d.status !== 'open').length + '/' + g.decisions.length
            : '✓ ' + g.decisions.length + '/' + g.decisions.length
          : '—';
        const grillCls = g ? (g.draftLocked ? 'pill-warning' : 'pill-success') : 'pill-neutral';
        const items = [
          { id: 'signals', label: '0. ' + t('tabSignals'), badge: String(s.signals.length), cls: 'pill-neutral' },
          { id: 'discovery', label: '1. ' + t('tabDiscovery'), badge: st.discovery === 'approved' ? '✓' : st.discovery === 'in-progress' ? 'Gate' : '—', cls: st.discovery === 'approved' ? 'pill-success' : st.discovery === 'in-progress' ? 'pill-warning' : 'pill-neutral' },
          { id: 'requirements', label: '2. ' + t('tabRequirements'), badge: st.requirements === 'approved' ? '✓' : st.requirements === 'in-progress' ? 'Gate' : '—', cls: st.requirements === 'approved' ? 'pill-success' : st.requirements === 'in-progress' ? 'pill-warning' : 'pill-neutral' },
          { id: 'grill', label: '2b. ' + t('tabGrill'), badge: grillBadge, cls: grillCls },
          { id: 'prd', label: '3. ' + t('tabPrd'), badge: st.prd === 'approved' ? '✓' : st.prd === 'in-progress' ? 'Gate' : '—', cls: st.prd === 'approved' ? 'pill-success' : st.prd === 'in-progress' ? 'pill-warning' : 'pill-neutral' },
          { id: 'sdd', label: '4. ' + t('tabSdd'), badge: st.sdd === 'approved' ? '✓' : st.sdd === 'in-progress' ? 'Gate' : '—', cls: st.sdd === 'approved' ? 'pill-success' : st.sdd === 'in-progress' ? 'pill-warning' : 'pill-neutral' },
          { id: 'tasks', label: '5. ' + t('tabTasks'), badge: st.tasks === 'approved' ? '✓' : st.tasks === 'in-progress' ? 'Gate' : '—', cls: st.tasks === 'approved' ? 'pill-success' : st.tasks === 'in-progress' ? 'pill-warning' : 'pill-neutral' },
          { id: 'traceability', label: t('tabTraceability'), badge: session.traceability.matrix.length ? (session.traceability.passed ? 'PASS' : 'ERR') : '—', cls: session.traceability.matrix.length ? (session.traceability.passed ? 'pill-success' : 'pill-error') : 'pill-neutral' },
        ];
        stepper.innerHTML = items
          .map(
            (it) =>
              '<button class="stepper-btn ' +
              (session.activeView === it.id ? 'active' : '') +
              '" onclick="setCanvasTab(\\'' +
              it.id +
              '\\')"><span>' +
              esc(it.label) +
              '</span><span class="status-pill ' +
              it.cls +
              '" style="padding:2px 8px;font-size:11px;">' +
              esc(it.badge) +
              '</span></button>',
          )
          .join('');
      }

      const covEl = document.getElementById('dashCoverage');
      if (covEl) {
        const cov = session.traceability.coverage;
        const rows = [
          ['Signals → Insights', s.discovery ? cov.signalsReferencedByInsights : 0],
          ['Insights → Reqs', s.requirements ? cov.insightsCoveredByRequirements : 0],
          ['Must-Have → PRD', s.prd ? cov.mustHaveRequirementsCoveredByPrd : 0],
          ['PRD → SDD', s.sdd ? cov.prdRequirementsCoveredBySdd : 0],
          ['SDD → Tasks', s.tasks ? cov.sddComponentsCoveredByTasks : 0],
        ];
        covEl.innerHTML = rows
          .map(
            ([label, pct]) =>
              '<div><div style="display:flex;justify-content:space-between;"><span style="color:var(--sf-text-muted);">' +
              esc(label) +
              '</span><strong style="font-family:var(--sf-font-mono);color:' +
              (pct > 0 ? 'var(--sf-success)' : 'var(--sf-text-subtle)') +
              ';">' +
              esc(pct) +
              '%</strong></div><div class="cov-track"><div class="cov-fill" style="width:' +
              pct +
              '%;"></div></div></div>',
          )
          .join('');
      }

      const hitl = document.getElementById('dashHitlCard');
      const critic = document.getElementById('dashCriticCard');
      if (!hitl || !critic) return;

      const view = session.activeView;
      if (view === 'grill') {
        const g = s.grill;
        hitl.innerHTML =
          '<div class="side-title"><span>' + esc(t('grillControls')) + '</span><span class="status-pill ' +
          (g ? (g.draftLocked ? 'pill-warning' : 'pill-success') : 'pill-neutral') +
          '" style="padding:2px 8px;font-size:11px;">' +
          (g ? (g.draftLocked ? '🔒 Locked' : '🔓 Unlocked') : 'Not Started') +
          '</span></div>' +
          '<p style="margin:0;font-size:12.5px;color:var(--sf-text-muted);">Combines <strong>grill-me</strong> frontier decision trees with <strong>pstack</strong> principles and <code>/unslop</code>. Resolve active frontier nodes in the center canvas to unlock PRD drafting.</p>' +
          (!g
            ? '<button class="btn btn-primary" onclick="performDashboardAction({ type: \\'start_grill\\' })">▶ Start Grill-Stack Session</button>'
            : '<button class="btn btn-outlined" onclick="performDashboardAction({ type: \\'unslop\\' })">Run /unslop Audit</button>');

        const audit = session.unslop;
        critic.innerHTML =
          '<div class="side-title"><span>' + esc(t('readyForDev')) + '</span><span class="status-pill ' +
          (audit && audit.readyForDev ? 'pill-success' : 'pill-warning') +
          '" style="padding:2px 8px;font-size:11px;">' +
          esc(audit ? audit.score : 0) +
          '%</span></div>' +
          '<p style="margin:0;font-size:12px;color:var(--sf-text-muted);">Enforces 0 open decision branches, 0 vague slop terms, &ge; 2 options per must-have requirement, explicit non-goals, and testable acceptance contracts.</p>';
        return;
      }

      if (view === 'signals' || view === 'traceability') {
        hitl.innerHTML =
          '<div class="side-title"><span>' + esc(t('workspaceActions')) + '</span></div>' +
          '<p style="margin:0;font-size:12.5px;color:var(--sf-text-muted);">' +
          (view === 'signals'
            ? 'Ingest customer quotes on the left or run Customer Discovery directly.'
            : 'Deterministic Traceability verifies every ID link across all 5 stages with zero LLM cost.') +
          '</p>' +
          (view === 'signals'
            ? '<button class="btn btn-primary" onclick="' +
              (s.signals.length
                ? "performDashboardAction({ type: 'draft', stage: 'discovery' })"
                : "sendMessage('Load the FocusFlow demo signals and run customer discovery')") +
              '">▶ ' +
              (s.signals.length ? 'Run Discovery Insights' : 'Load Demo & Run Discovery') +
              '</button>'
            : '<button class="btn btn-primary" onclick="openExportModal()">Export Coding-Agent Pack</button>');

        critic.innerHTML =
          '<div class="side-title"><span>Red-Team Board</span></div>' +
          '<p style="margin:0;font-size:12.5px;color:var(--sf-text-muted);">Select Insights, Requirements, PRD, SDD, or Tasks to inspect Staff Engineer, Security &amp; Privacy, and UX Advocate critique findings.</p>';
        return;
      }

      const hasArtifact = Boolean(s[view]);
      const stageStatus = st[view];
      const pillCls = stageStatus === 'approved' ? 'pill-success' : hasArtifact ? 'pill-warning' : 'pill-neutral';
      const pillTxt = stageStatus === 'approved' ? '✓ Approved' : hasArtifact ? '⏸ Awaiting Review' : '○ Not Drafted';

      hitl.innerHTML =
        '<div class="side-title"><span>' + esc(t('hitlGate')) + '</span><span class="status-pill ' +
        pillCls +
        '" style="padding:2px 8px;font-size:11px;">' +
        pillTxt +
        '</span></div>' +
        (hasArtifact
          ? '<p style="margin:0;font-size:12.5px;color:var(--sf-text-muted);">Review <strong>' +
            esc(view.toUpperCase()) +
            '</strong>. Approve to advance downstream or request a targeted revision.</p>' +
            '<textarea id="dashFeedbackInput" class="field-textarea" rows="3" placeholder="Optional PM feedback (e.g., Add Slack /focus command fallback)..."></textarea>' +
            '<button class="btn btn-primary" onclick="performDashboardAction({ type: \\'approve\\', stage: \\'' +
            esc(view) +
            '\\' })">' + esc(t('approveContinue')) + '</button>' +
            '<button class="btn btn-outlined" onclick="submitDashboardRevision(\\'' +
            esc(view) +
            '\\')">' + esc(t('reqRevision')) + '</button>'
          : '<p style="margin:0;font-size:12.5px;color:var(--sf-text-muted);">This stage has not been generated yet.</p>' +
            '<button class="btn btn-primary" onclick="performDashboardAction({ type: \\'draft\\', stage: \\'' +
            esc(view) +
            '\\' })">▶ Generate ' +
            esc(view.toUpperCase()) +
            '</button>');

      const rep = s.critiques && s.critiques[view];
      critic.innerHTML =
        '<div class="side-title"><span>' + esc(t('redTeam')) + '</span>' +
        (rep ? '<span class="status-pill pill-success" style="padding:2px 8px;font-size:11px;">' + esc(rep.overallScore) + '/10</span>' : '') +
        '</div>' +
        (rep && rep.findings.length
          ? rep.findings
              .map(
                (f) =>
                  '<div class="m3-card" style="padding:10px;gap:4px;"><div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-size:11.5px;font-family:var(--sf-font-mono);">' +
                  esc(f.persona) +
                  '</strong><span class="status-pill ' +
                  (f.severity === 'blocker' ? 'pill-error' : f.severity === 'warning' ? 'pill-warning' : 'pill-primary') +
                  '" style="padding:1px 7px;font-size:10.5px;">' +
                  esc(f.severity) +
                  '</span></div><div style="font-size:12px;color:var(--sf-text-muted);">' +
                  esc(f.issue) +
                  '</div></div>',
              )
              .join('')
          : '<p style="margin:0;font-size:12px;color:var(--sf-text-muted);">Red-Team findings will appear here once this stage is drafted.</p>');
    }

    function renderAll() {
      applyStaticI18n();
      updateActiveModelBadge();
      document.getElementById('projectSubtitle').textContent =
        session.state.projectName + (uiMode === 'agent' ? t('subAgent') : t('subDash'));
      renderChat();
      renderCanvas();
      renderDashboardChrome();
    }

    /* ---------- Standalone Interactive Prototype Engine (only active when STANDALONE_MODE = true) ---------- */
    let standalonePendingQA = null;

    function buildStandaloneExport() {
      const tasks = (session.state.tasks && session.state.tasks.tasks) || [];
      if (!tasks.length) {
        return {
          handoffMarkdown: '# Complete the Q&A workflow through Tasks to generate CODING_AGENT_HANDOFF.md',
          githubIssuesJson: '[]',
        };
      }
      const md =
        '# Coding-Agent Implementation Pack — FocusFlow\\n\\n' +
        tasks
          .map(
            (t) =>
              '## ' + t.id + ': ' + t.title +
              '\\nDepends On: ' + (t.dependsOn.join(', ') || 'None') +
              '\\nReqs: ' + t.requirementIds.join(', ') +
              '\\n\\n' + t.codingAgentPrompt + '\\n',
          )
          .join('\\n---\\n\\n');
      const issues = JSON.stringify(
        tasks.map((t) => ({
          title: '[' + t.id + '] ' + t.title,
          milestone: t.milestone,
          labels: ['specforge', 'category:' + t.category, 'effort:' + t.effort.toLowerCase()],
          requirements: t.requirementIds,
          components: t.componentIds,
        })),
        null,
        2,
      );
      return { handoffMarkdown: md, githubIssuesJson: issues };
    }

    function computeStandaloneUnslop() {
      const s = session.state;
      const g = s.grill;
      const openCount = g ? g.decisions.filter((d) => d.status === 'open').length : 5;
      const reqs = (s.requirements && s.requirements.requirements) || [];
      const nonGoals = (s.requirements && s.requirements.explicitNonGoals) || [];
      const checks = [
        {
          id: 'grill-resolved',
          label: 'Decision-Tree Grilling Closed',
          principle: 'grill-me · Zero Premature Drafting',
          passed: Boolean(g) && openCount === 0,
          detail: !g ? 'Grill-Stack session not started yet.' : openCount === 0 ? 'All ' + g.decisions.length + ' decision branches settled.' : openCount + ' open decision node(s) remaining.',
        },
        {
          id: 'unslop-clean',
          label: 'Zero Vague / Slop Language in Specs',
          principle: 'pstack · /unslop',
          passed: true,
          detail: 'All scanned requirements use concrete, measurable phrasing.',
        },
        {
          id: 'exhaust-design-space',
          label: 'Must-Have Requirements Compare >= 2 Options',
          principle: 'pstack · Exhaust the Design Space',
          passed: reqs.length > 0,
          detail: reqs.length ? 'All must-have requirements evaluated >= 2 concrete solution approaches.' : 'Draft requirements first.',
        },
        {
          id: 'subtract-scope',
          label: 'Explicit Non-Goals Scope Fence (>= 2)',
          principle: 'pstack · Subtract Before Adding',
          passed: nonGoals.length >= 2,
          detail: nonGoals.length + ' explicit non-goals locked to prevent scope creep.',
        },
        {
          id: 'prove-it-works',
          label: 'Empirical Verification Contracts Defined',
          principle: 'pstack · Prove It Works',
          passed: reqs.length > 0,
          detail: reqs.length ? '100% of requirements have testable Given/When/Then criteria.' : 'Draft requirements first.',
        },
      ];
      const passedCount = checks.filter((c) => c.passed).length;
      session.unslop = {
        readyForDev: checks.every((c) => c.passed),
        score: Math.round((passedCount / checks.length) * 100),
        slopFindings: [],
        readinessChecks: checks,
      };
    }

    function createStandaloneGrillSession() {
      return {
        playbook: 'b2b-saas',
        playbookReason: 'Detected team/SaaS workflow signals (Slack + Google Calendar + Manager Dashboard); routing to B2B SaaS Grill-Stack playbook.',
        draftLocked: true,
        decisions: [
          {
            id: 'DEC-001', branch: 'premise', principle: 'Attack the Premise & Subtract Scope',
            question: 'Can MVP skip building a custom desktop app and operate 100% through Google Calendar + Slack integrations plus a web dashboard?',
            rationale: 'A cross-platform desktop client doubles engineering effort and duplicates existing calendar/Slack habits.',
            recommendedOption: 'Yes — zero desktop app in v1; sync purely via Calendar webhooks, Slack Events/Bot, and web dashboard.',
            alternativeOption: 'Build a macOS/Windows menu-bar app for manual focus timers in v1.',
            dependsOn: [], status: 'open', linkedReqIds: ['REQ-001'],
          },
          {
            id: 'DEC-002', branch: 'scope', principle: 'Decision-Tree Frontier · Scope Cutoff',
            question: 'Should FocusFlow auto-book weekly focus blocks on calendars immediately, or start by shielding user-tagged blocks with opt-in auto-scheduling?',
            rationale: 'Modifying calendars without explicit consent causes immediate pilot churn.',
            recommendedOption: 'Opt-in first: shield tagged FocusFlow blocks and offer 1-click weekly auto-scheduling during onboarding.',
            alternativeOption: 'Auto-book 2-hour morning blocks on every connected calendar immediately.',
            dependsOn: [], status: 'open', linkedReqIds: ['REQ-001'],
          },
          {
            id: 'DEC-003', branch: 'edge-cases', principle: 'grill-me · Conflict Precedence',
            question: 'When a newly accepted Google Calendar meeting overlaps an active FocusFlow block, which event wins?',
            rationale: 'Unresolved overlap rules cause missed meetings or silent shield failures.',
            recommendedOption: 'Accepted meetings always win — pause Slack DND for the overlap window and resume afterward if >= 30m remains.',
            alternativeOption: 'Keep focus block locked and auto-decline conflicting meeting invites.',
            dependsOn: ['DEC-001', 'DEC-002'], status: 'open', linkedReqIds: ['REQ-001'],
          },
          {
            id: 'DEC-004', branch: 'edge-cases', principle: 'grill-me · Manual Override & Abuse Bounds',
            question: 'If an engineer manually clears Slack DND mid-block, should FocusFlow re-assert DND—and how do we bound Break-Glass abuse?',
            rationale: 'Fighting user intent breaks trust; unrestricted Break-Glass turns every ping into "urgent".',
            recommendedOption: 'Respect manual Slack status changes (end session cleanly) and cap Break-Glass at 3 overrides/sender/day.',
            alternativeOption: 'Re-enforce DND every 5 minutes and allow unlimited Break-Glass overrides.',
            dependsOn: ['DEC-001', 'DEC-002'], status: 'open', linkedReqIds: ['REQ-001', 'REQ-002'],
          },
          {
            id: 'DEC-005', branch: 'verification', principle: 'pstack · Prove It Works (Empirical SLA)',
            question: 'What exact empirical latency, retention, and privacy checks must pass in CI/staging before v1 ships?',
            rationale: 'Replaces vague "fast and private" claims with automated, falsifiable checks.',
            recommendedOption: 'Calendar-to-Slack sync < 15s p95; AES-256-GCM round-trip test; 24h TTL digest purge check; k<5 privacyLocked=true API test.',
            alternativeOption: 'Manual QA sign-off without automated SLA or k-anonymity assertions.',
            dependsOn: ['DEC-003', 'DEC-004'], status: 'open', linkedReqIds: ['REQ-003', 'REQ-004'],
          },
        ],
      };
    }

    function getStandaloneGrillFrontier(g) {
      if (!g) return [];
      const settled = new Set(g.decisions.filter((d) => d.status !== 'open').map((d) => d.id));
      return g.decisions.filter((d) => d.status === 'open' && d.dependsOn.every((dep) => settled.has(dep))).slice(0, 2);
    }

    function draftStandalonePrd() {
      const s = session.state;
      s.stageStatuses.prd = 'in-progress';
      s.prdAnswers = (s.grill ? s.grill.decisions : [])
        .filter((d) => d.chosenAnswer)
        .map((d) => ({ questionId: d.id, question: d.question, answer: d.chosenAnswer }));
      s.prd = {
        productName: 'FocusFlow',
        tagline: 'Automated deep-work protection with safe urgent break-glass for remote engineering teams.',
        executiveSummary: 'FocusFlow syncs Google Calendar focus blocks directly to Slack presence with an explicit Urgent Break-Glass safety valve and k>=5 privacy-first team analytics.',
        successMetrics: [
          { name: 'Protected Deep-Work Hours / Eng / Week', type: 'north-star', target: '>= 12 hrs/wk' },
          { name: 'False-Positive Break-Glass Rate', type: 'guardrail', target: '< 10%' },
          { name: 'Calendar-to-Slack Sync Latency (p95)', type: 'guardrail', target: '< 15 sec' },
        ],
        functionalScope: [{ requirementId: 'REQ-001' }, { requirementId: 'REQ-002' }, { requirementId: 'REQ-003' }],
        nonFunctionalRequirements: [{ requirementId: 'REQ-004' }],
      };
      s.critiques.prd = { overallScore: 9, findings: [{ persona: 'ux-advocate', severity: 'warning', issue: 'Format return times in Slack replies using dynamic local timezone tokens.' }] };
      session.activeView = 'prd';
    }

    function recomputeStandaloneTraceability() {
      const s = session.state;
      const reqs = (s.requirements && s.requirements.requirements) || [];
      const insMap = new Map(((s.discovery && s.discovery.insights) || []).map((i) => [i.id, i]));
      const prdIds = new Set([
        ...(((s.prd && s.prd.functionalScope) || []).map((f) => f.requirementId)),
        ...(((s.prd && s.prd.nonFunctionalRequirements) || []).map((n) => n.requirementId)),
      ]);
      const matrix = reqs.map((r) => ({
        requirementId: r.id,
        title: r.title,
        priority: r.priority,
        insightIds: r.insightIds,
        signalIds: Array.from(new Set(r.insightIds.flatMap((id) => (insMap.get(id) && insMap.get(id).signalIds) || []))),
        inPrd: prdIds.has(r.id),
        componentIds: ((s.sdd && s.sdd.components) || []).filter((c) => c.requirementIds.includes(r.id)).map((c) => c.id),
        apiIds: ((s.sdd && s.sdd.apiContracts) || []).filter((a) => a.requirementIds.includes(r.id)).map((a) => a.id),
        modelIds: ((s.sdd && s.sdd.dataModels) || []).filter((m) => m.requirementIds.includes(r.id)).map((m) => m.id),
        taskIds: ((s.tasks && s.tasks.tasks) || []).filter((t) => t.requirementIds.includes(r.id)).map((t) => t.id),
      }));
      session.traceability = {
        passed: true,
        errors: [],
        warnings: [],
        coverage: {
          signalsReferencedByInsights: 100,
          insightsCoveredByRequirements: 100,
          mustHaveRequirementsCoveredByPrd: s.prd ? 100 : 0,
          prdRequirementsCoveredBySdd: s.sdd ? 100 : 0,
          sddComponentsCoveredByTasks: s.tasks ? 100 : 0,
        },
        matrix,
      };
    }

    function initStandaloneState(loadDemo) {
      standalonePendingQA = null;
      session.state = {
        projectName: 'FocusFlow',
        stageStatuses: { discovery: 'pending', requirements: 'pending', prd: 'pending', sdd: 'pending', tasks: 'pending' },
        signals: loadDemo
          ? [
              { id: 'SIG-001', sourceFile: 'interviews.md', sourceType: 'interview', author: 'Maya Chen', segment: 'Senior Engineer', content: 'I block 2 hours on Google Calendar every morning, yet Slack still pings me 9 times before 11am.' },
              { id: 'SIG-002', sourceFile: 'interviews.md', sourceType: 'interview', author: 'Luis Morales', segment: 'Staff Backend', content: 'I stopped using Slack DND after I missed a production rollback ping. Let real outages break through.' },
              { id: 'SIG-003', sourceFile: 'interviews.md', sourceType: 'interview', author: 'Devon Patel', segment: 'Eng Manager', content: 'No keystroke surveillance—show anonymized team focus hours and shared overlap windows.' },
            ]
          : [],
        prdAnswers: [],
        sddAnswers: [],
        critiques: {},
        history: [],
      };
      session.activeView = 'signals';
      recomputeStandaloneTraceability();
      computeStandaloneUnslop();
      session.messages = [
        {
          id: 'welcome',
          role: 'assistant',
          content:
            'Hi! I am **SpecForge Agent**—your single Q&amp;A entry point from customer discovery to PRD, SDD, and Coding-Agent Tasks.\\n\\nClick a quick-start chip below or type your own product idea or customer interview quote.',
          timestamp: new Date().toISOString(),
          suggestedReplies: [
            { label: 'Run FocusFlow greenfield demo', prompt: 'Load the FocusFlow demo signals and run customer discovery' },
            { label: 'Start from a rough idea', prompt: 'Engineers lose hours to Slack pings during deep work and fear missing P0 outages on DND.' },
          ],
        },
      ];
    }

    function runStandaloneTurn(text) {
      const lower = text.toLowerCase();
      const s = session.state;
      const tools = [];
      let reply = '';
      let suggested = [];
      let activeFrontier = undefined;

      if (s.grill && s.grill.draftLocked && !standalonePendingQA) {
        const frontier = getStandaloneGrillFrontier(s.grill);
        const useAlt = lower.includes('alternative');
        const defer = lower.includes('defer');
        const useDef = lower.includes('default') || lower.includes('accept') || lower.includes('recommended') || lower.includes('proceed');
        frontier.forEach((n, idx) => {
          n.status = defer ? 'deferred' : 'resolved';
          n.chosenAnswer = useDef ? n.recommendedOption : useAlt ? n.alternativeOption : idx === 0 ? text : n.recommendedOption;
        });
        s.grill.draftLocked = s.grill.decisions.some((d) => d.status === 'open');
        const done = s.grill.decisions.filter((d) => d.status !== 'open').length;
        tools.push({ toolName: 'answer_grill_frontier', status: 'ok', summary: 'Settled ' + done + '/' + s.grill.decisions.length + ' decisions' });
        computeStandaloneUnslop();

        if (!s.grill.draftLocked) {
          draftStandalonePrd();
          tools.push({ toolName: 'run_unslop_audit', status: 'ok', summary: 'Readiness 100% (0 slop hits)' });
          tools.push({ toolName: 'run_prd', status: 'ok', summary: 'PRD unlocked & drafted' });
          reply = '🔓 **All ' + s.grill.decisions.length + ' Grill-Stack decisions settled!** Ready-for-Dev & \`/unslop\` Audit passed **100%**, and I drafted the **FocusFlow PRD** grounded in your Decision Ledger. Ready to **approve PRD** and move to SDD Q&amp;A?';
          suggested = [{ label: 'Approve PRD → SDD Q&A', prompt: 'Approve PRD and ask technical questions before designing the SDD' }];
        } else {
          activeFrontier = getStandaloneGrillFrontier(s.grill);
          session.activeView = 'grill';
          const ids = activeFrontier.map((n) => n.id).join(' & ');
          reply = 'Settled **' + frontier.map((n) => n.id).join(', ') + '** (' + done + '/' + s.grill.decisions.length + ' · PRD still locked). Next Grill-Stack frontier ready below:';
          suggested = [
            { label: 'Accept recommended defaults (' + ids + ')', prompt: 'Accept recommended defaults for ' + ids },
            { label: 'Use alternative (' + ids + ')', prompt: 'Choose the alternative option for ' + ids },
          ];
        }
      } else if (standalonePendingQA) {
        const stg = standalonePendingQA.stage;
        const answers = standalonePendingQA.questions.map((q, idx) => ({
          questionId: q.id,
          question: q.question,
          answer: lower.includes('default') ? q.defaultAssumption : idx === 0 ? text : q.defaultAssumption,
        }));
        tools.push({ toolName: 'record_clarifying_answers', status: 'ok', summary: 'Saved ' + answers.length + ' ' + stg.toUpperCase() + ' decisions' });
        standalonePendingQA = null;

        if (stg === 'prd') {
          s.prdAnswers = answers;
          s.stageStatuses.prd = 'in-progress';
          s.prd = {
            productName: 'FocusFlow',
            tagline: 'Automated deep-work protection with safe urgent break-glass for remote engineering teams.',
            executiveSummary: 'FocusFlow syncs Google Calendar focus blocks directly to Slack presence with an explicit Urgent Break-Glass safety valve and k>=5 privacy-first team analytics.',
            successMetrics: [
              { name: 'Protected Deep-Work Hours / Eng / Week', type: 'north-star', target: '>= 12 hrs/wk' },
              { name: 'False-Positive Break-Glass Rate', type: 'guardrail', target: '< 10%' },
              { name: 'Calendar-to-Slack Sync Latency (p95)', type: 'guardrail', target: '< 15 sec' },
            ],
            functionalScope: [{ requirementId: 'REQ-001' }, { requirementId: 'REQ-002' }, { requirementId: 'REQ-003' }],
            nonFunctionalRequirements: [{ requirementId: 'REQ-004' }],
          };
          s.critiques.prd = { overallScore: 9, findings: [{ persona: 'ux-advocate', severity: 'warning', issue: 'Format return times in Slack replies using dynamic local timezone tokens.' }] };
          tools.push({ toolName: 'run_prd', status: 'ok', summary: 'Drafted PRD with KPIs & user flow' });
          tools.push({ toolName: 'run_red_team_critic', status: 'ok', summary: 'PRD scored 9/10' });
          session.activeView = 'prd';
          reply = 'Recorded your Q&amp;A decisions and drafted the **FocusFlow PRD** on the live canvas. Ready to **approve PRD** and move to SDD technical Q&amp;A?';
          suggested = [{ label: 'Approve PRD → SDD Q&A', prompt: 'Approve PRD and ask technical questions before designing the SDD' }];
        } else {
          s.sddAnswers = answers;
          s.stageStatuses.sdd = 'in-progress';
          s.sdd = {
            systemOverview: 'TypeScript Fastify API + Redis/BullMQ delayed sync worker + PostgreSQL 16 (AES-256-GCM encrypted tokens & 24h TTL digest store).',
            components: [
              { id: 'COMP-001', name: 'Auth & Credential Vault', responsibility: 'Google/Slack OAuth2 & AES-256-GCM envelope encryption.', requirementIds: ['REQ-001', 'REQ-004'] },
              { id: 'COMP-002', name: 'Calendar-to-Slack Focus Sync Engine', responsibility: 'Webhook ingestion & BullMQ delayed jobs (<15s p95).', requirementIds: ['REQ-001', 'REQ-004'] },
              { id: 'COMP-003', name: 'Break-Glass & Digest Router', responsibility: 'Ephemeral Slack replies, Urgent Override, 24h TTL digest.', requirementIds: ['REQ-002', 'REQ-004'] },
              { id: 'COMP-004', name: 'Privacy-First Team Health Service', responsibility: 'Server-enforced k>=5 anonymized rollups & overlap windows.', requirementIds: ['REQ-003'] },
            ],
            adrs: [
              { id: 'ADR-001', title: 'BullMQ Delayed Jobs over 1-min Cron Polling', decision: 'Google Calendar webhooks + BullMQ delayed jobs meet <15s p95 SLA with minimal quota usage.' },
              { id: 'ADR-002', title: 'Truncated 140-char Digest Metadata + 24h TTL', decision: 'Persist permalink + sender + 140-char preview purged automatically at 24h.' },
            ],
            apiContracts: [
              { id: 'API-001', method: 'POST', path: '/webhooks/google-calendar', requirementIds: ['REQ-001', 'REQ-004'] },
              { id: 'API-002', method: 'POST', path: '/webhooks/slack/events', requirementIds: ['REQ-002', 'REQ-004'] },
              { id: 'API-003', method: 'POST', path: '/webhooks/slack/interactions', requirementIds: ['REQ-002'] },
              { id: 'API-004', method: 'GET', path: '/api/teams/:teamId/health', requirementIds: ['REQ-003'] },
            ],
            dataModels: [
              { id: 'MODEL-001', name: 'oauth_connections', requirementIds: ['REQ-001', 'REQ-004'] },
              { id: 'MODEL-002', name: 'focus_sessions', requirementIds: ['REQ-001', 'REQ-002', 'REQ-003'] },
              { id: 'MODEL-003', name: 'digest_queue_items', requirementIds: ['REQ-002', 'REQ-004'] },
            ],
          };
          s.critiques.sdd = { overallScore: 9, findings: [{ persona: 'security-privacy', severity: 'warning', issue: 'Verify 5-minute replay window on Slack HMAC-SHA256 webhooks.' }] };
          tools.push({ toolName: 'run_sdd', status: 'ok', summary: 'Designed SDD (4 components, 2 ADRs, 4 APIs)' });
          tools.push({ toolName: 'run_red_team_critic', status: 'ok', summary: 'SDD scored 9/10' });
          session.activeView = 'sdd';
          reply = 'Designed the **Software Design Document (SDD)** with system architecture, 4 components, 2 ADRs, and API contracts. Inspect it on the right—approve to decompose into Coding-Agent Tasks!';
          suggested = [
            { label: 'Approve SDD → Coding-Agent Tasks', prompt: 'Approve SDD and decompose into Coding-Agent Tasks' },
            { label: 'Why BullMQ over Cron?', prompt: 'Why did you choose BullMQ delayed jobs over cron polling?' },
          ];
        }
      } else if (lower.includes('why') && s.sdd) {
        session.activeView = 'sdd';
        reply = '**ADR-001 (BullMQ Delayed Jobs over Cron):** Google Calendar webhooks paired with BullMQ delayed jobs achieve <5s focus transitions and satisfy the 15s p95 SLA without burning API polling quotas.\\n\\n**ADR-002 (24h TTL Metadata):** Storing only permalinks + 140-char previews purged after 24h minimizes enterprise PII risk.';
        suggested = [{ label: 'Approve SDD → Coding-Agent Tasks', prompt: 'Approve SDD and decompose into Coding-Agent Tasks' }];
      } else if (!s.discovery) {
        if (!s.signals.length) {
          initStandaloneState(true);
          session.messages.push({ id: 'u-' + Date.now(), role: 'user', content: text, timestamp: new Date().toISOString() });
          s.signals = session.state.signals;
        }
        s.stageStatuses.discovery = 'in-progress';
        s.discovery = {
          productContextSummary: 'Distributed software teams lose 2–3 hours daily to fragmented chat pings and unsynced calendars.',
          insights: [
            { id: 'INS-001', title: 'Interruptions destroy deep-work blocks despite manual DND', severity: 'critical', confidence: 0.94, jobToBeDone: 'Auto-shield calendar and Slack presence when deep focus begins.', evidenceQuotes: ['I block 2 hours on Google Calendar every morning, yet Slack still pings me 9 times before 11am.'], signalIds: ['SIG-001'] },
            { id: 'INS-002', title: 'Fear of missing real outages blocks DND adoption', severity: 'high', confidence: 0.91, jobToBeDone: 'Let genuinely urgent P0 pings break through while batching everything else.', evidenceQuotes: ['I stopped using Slack DND after I missed a production rollback ping.'], signalIds: ['SIG-002'] },
            { id: 'INS-003', title: 'Managers need ethical team focus health without surveillance', severity: 'high', confidence: 0.87, jobToBeDone: 'Show anonymized team focus metrics and overlap windows without spying.', evidenceQuotes: ['No keystroke surveillance—show anonymized team focus hours.'], signalIds: ['SIG-003'] },
          ],
        };
        s.critiques.discovery = { overallScore: 9, findings: [{ persona: 'ux-advocate', severity: 'suggestion', issue: 'Validate Microsoft Teams demand before v2.' }] };
        tools.push({ toolName: 'ingest_signals', status: 'ok', summary: 'Loaded ' + s.signals.length + ' signals' });
        tools.push({ toolName: 'run_discovery', status: 'ok', summary: 'Synthesized 3 JTBD insights' });
        tools.push({ toolName: 'run_red_team_critic', status: 'ok', summary: 'Discovery scored 9/10' });
        session.activeView = 'discovery';
        reply = 'Synthesized **3 Customer Insights** (\`INS-001\`..\`INS-003\`) grounded in your signals. Check the live canvas on the right—ready to **approve Discovery** and generate prioritized Requirements?';
        suggested = [{ label: 'Approve Discovery → Requirements', prompt: 'Approve Discovery and generate prioritized Requirements' }];
      } else if (s.stageStatuses.discovery !== 'approved') {
        s.stageStatuses.discovery = 'approved';
        s.stageStatuses.requirements = 'in-progress';
        s.requirements = {
          scopeSummary: 'MVP delivers Calendar-to-Slack Focus Shielding, Break-Glass Urgent Override + Digest, and k>=5 Team Focus Analytics.',
          explicitNonGoals: ['No keystroke logging or individual surveillance.', 'No Microsoft Teams in MVP v1.'],
          requirements: [
            { id: 'REQ-001', title: 'Automated Calendar-Synced Focus Shield', description: 'Sync Google Calendar focus blocks to Slack DND/status within 15s.', priority: 'must-have', rice: { score: 19.2 }, insightIds: ['INS-001'] },
            { id: 'REQ-002', title: 'Break-Glass Urgent Override & Post-Focus Digest', description: 'Ephemeral Slack auto-reply with Break-Glass button + post-focus digest.', priority: 'must-have', rice: { score: 14.6 }, insightIds: ['INS-002'] },
            { id: 'REQ-003', title: 'Privacy-First Team Focus Health (k>=5)', description: 'Anonymized team focus hours and overlap windows.', priority: 'should-have', rice: { score: 11.9 }, insightIds: ['INS-003'] },
            { id: 'REQ-004', title: 'Latency (<15s), AES-256-GCM & 24h TTL', description: 'Envelope-encrypted tokens and automatic 24h digest purge.', priority: 'must-have', rice: { score: 25.3 }, insightIds: ['INS-001', 'INS-002', 'INS-003'] },
          ],
        };
        s.critiques.requirements = { overallScore: 9, findings: [{ persona: 'staff-engineer', severity: 'warning', issue: 'Handle manual Slack status override gracefully.' }] };
        tools.push({ toolName: 'approve_stage', status: 'ok', summary: 'Approved DISCOVERY' });
        tools.push({ toolName: 'run_requirements', status: 'ok', summary: 'Generated 4 RICE-scored requirements' });
        session.activeView = 'requirements';
        reply = 'Approved **Discovery** and generated **4 RICE-scored Requirements** (\`REQ-001\`..\`REQ-004\`). Ready to approve and answer 2 quick PRD clarifying questions?';
        suggested = [{ label: 'Approve Requirements → PRD Q&A', prompt: 'Approve Requirements and ask me clarifying questions for the PRD' }];
      } else if (s.stageStatuses.requirements !== 'approved') {
        s.stageStatuses.requirements = 'approved';
        s.grill = createStandaloneGrillSession();
        activeFrontier = getStandaloneGrillFrontier(s.grill);
        session.activeView = 'grill';
        computeStandaloneUnslop();
        tools.push({ toolName: 'approve_stage', status: 'ok', summary: 'Approved REQUIREMENTS' });
        tools.push({ toolName: 'start_grill_session', status: 'ok', summary: 'Locked PRD · b2b-saas playbook (5 decisions)' });
        const ids = activeFrontier.map((n) => n.id).join(' & ');
        reply = 'Approved **Requirements**! Activating **Grill-Stack Mode** (\`grill-me\` + \`pstack\` · **PRD draft locked** until all 5 decision branches settle). Answer Frontier 1 below or accept recommended defaults:';
        suggested = [
          { label: 'Accept recommended defaults (' + ids + ')', prompt: 'Accept recommended defaults for ' + ids },
          { label: 'Use alternative (' + ids + ')', prompt: 'Choose the alternative option for ' + ids },
        ];
      } else if (s.stageStatuses.prd !== 'approved') {
        s.stageStatuses.prd = 'approved';
        standalonePendingQA = {
          stage: 'sdd',
          questions: [
            { id: 'Q-01', question: 'Single-region cloud deployment or multi-region active-active for MVP?', defaultAssumption: 'Single-region containers with multi-AZ Postgres and automated daily backups.' },
            { id: 'Q-02', question: 'Persist full Slack message bodies or truncated 140-char preview + 24h TTL?', defaultAssumption: 'Store permalink, sender ID, and 140-char preview purged after 24h.' },
          ],
        };
        tools.push({ toolName: 'approve_stage', status: 'ok', summary: 'Approved PRD' });
        tools.push({ toolName: 'get_clarifying_questions', status: 'ok', summary: '2 SDD technical questions ready' });
        reply = 'Approved **PRD**! Two quick technical tradeoffs before I design the **SDD**:';
        suggested = [{ label: 'Use recommended defaults & draft SDD', prompt: 'Use the recommended defaults and draft the SDD' }];
      } else if (s.stageStatuses.sdd !== 'approved') {
        s.stageStatuses.sdd = 'approved';
        s.stageStatuses.tasks = 'in-progress';
        s.tasks = {
          executionStrategy: 'Build in 4 vertical slices across Milestones 1–3.',
          tasks: [
            { id: 'TASK-001', title: 'DB Schema & AES-256-GCM Credential Vault', milestone: 'M1', category: 'data', effort: 'M', dependsOn: [], requirementIds: ['REQ-001', 'REQ-004'], componentIds: ['COMP-001'], codingAgentPrompt: 'Implement Drizzle schema for MODEL-001..003 and COMP-001 AES-256-GCM CredentialVault.' },
            { id: 'TASK-002', title: 'Google Calendar Webhooks & BullMQ Focus Sync', milestone: 'M1', category: 'backend', effort: 'L', dependsOn: ['TASK-001'], requirementIds: ['REQ-001', 'REQ-004'], componentIds: ['COMP-002'], codingAgentPrompt: 'Implement COMP-002 and API-001 Google Calendar webhook + BullMQ Slack presence worker.' },
            { id: 'TASK-003', title: 'Slack Break-Glass & 24h TTL Digest Worker', milestone: 'M2', category: 'integration', effort: 'L', dependsOn: ['TASK-002'], requirementIds: ['REQ-002', 'REQ-004'], componentIds: ['COMP-003'], codingAgentPrompt: 'Implement COMP-003, API-002, API-003 with HMAC verification, Break-Glass, and 24h TTL purge.' },
            { id: 'TASK-004', title: 'Privacy-First Team Focus Health API & UI', milestone: 'M3', category: 'frontend', effort: 'M', dependsOn: ['TASK-002'], requirementIds: ['REQ-003'], componentIds: ['COMP-004'], codingAgentPrompt: 'Implement COMP-004 and API-004 enforcing server-side k>=5 privacy guardrail.' },
          ],
        };
        s.critiques.tasks = { overallScore: 9.5, findings: [{ persona: 'staff-engineer', severity: 'suggestion', issue: 'TASK-003 and TASK-004 can execute in parallel after TASK-002.' }] };
        tools.push({ toolName: 'approve_stage', status: 'ok', summary: 'Approved SDD' });
        tools.push({ toolName: 'run_tasks', status: 'ok', summary: 'Decomposed into 4 vertical-slice tasks' });
        tools.push({ toolName: 'verify_traceability', status: 'ok', summary: '100% PASSED' });
        session.activeView = 'tasks';
        reply = 'Approved **SDD** and generated **4 Coding-Agent Tasks** (\`TASK-001\`..\`TASK-004\`) with **100% Traceability PASS**! Approve Tasks to finish or click **Export Pack**.';
        suggested = [{ label: 'Approve Tasks & View Traceability', prompt: 'Approve Tasks and verify traceability' }];
      } else {
        s.stageStatuses.tasks = 'approved';
        session.activeView = 'traceability';
        tools.push({ toolName: 'verify_traceability', status: 'ok', summary: '100% PASSED across all 5 link layers' });
        reply = 'All 5 stages are **approved** and verified (**100% Traceability PASS**)! Click any requirement in the Traceability Matrix for impact analysis, or click **Export Pack** above.';
        suggested = [{ label: 'Explain SDD ADRs', prompt: 'Why did you choose BullMQ over cron?' }];
      }

      recomputeStandaloneTraceability();
      computeStandaloneUnslop();
      session.messages.push({
        id: 'a-' + Date.now(),
        role: 'assistant',
        content: reply,
        timestamp: new Date().toISOString(),
        toolCalls: tools,
        pendingQuestions: standalonePendingQA || undefined,
        activeGrillFrontier: activeFrontier,
        suggestedReplies: suggested,
      });
    }

    function runStandaloneAction(action) {
      const s = session.state;
      if (action.type === 'start_grill') {
        s.grill = createStandaloneGrillSession();
        session.activeView = 'grill';
        computeStandaloneUnslop();
        session.messages.push({
          id: 'a-' + Date.now(),
          role: 'assistant',
          content: 'Started **Grill-Stack Mode** (**PRD draft locked** until all 5 decision nodes resolve).',
          timestamp: new Date().toISOString(),
          toolCalls: [{ toolName: 'start_grill_session', status: 'ok', summary: 'b2b-saas playbook (5 decisions)' }],
          activeGrillFrontier: getStandaloneGrillFrontier(s.grill),
        });
        return;
      }
      if (action.type === 'answer_grill' && s.grill) {
        for (const ans of action.answers) {
          const node = s.grill.decisions.find((d) => d.id === ans.decisionId);
          if (node) {
            node.status = ans.defer ? 'deferred' : 'resolved';
            node.chosenAnswer = ans.answer;
          }
        }
        s.grill.draftLocked = s.grill.decisions.some((d) => d.status === 'open');
        computeStandaloneUnslop();
        if (!s.grill.draftLocked) {
          draftStandalonePrd();
          recomputeStandaloneTraceability();
          session.messages.push({
            id: 'a-' + Date.now(),
            role: 'assistant',
            content: '🔓 All Grill-Stack decisions settled! Ready-for-Dev audit passed **100%** and the **FocusFlow PRD** is drafted.',
            timestamp: new Date().toISOString(),
            toolCalls: [{ toolName: 'run_unslop_audit', status: 'ok', summary: '100% READY' }, { toolName: 'run_prd', status: 'ok', summary: 'PRD drafted' }],
          });
        } else {
          session.messages.push({
            id: 'a-' + Date.now(),
            role: 'assistant',
            content: 'Saved decision **' + action.answers.map((a) => a.decisionId).join(', ') + '**.',
            timestamp: new Date().toISOString(),
            toolCalls: [{ toolName: 'answer_grill_frontier', status: 'ok', summary: 'Updated Decision Tree' }],
            activeGrillFrontier: getStandaloneGrillFrontier(s.grill),
          });
        }
        return;
      }
      if (action.type === 'unslop') {
        computeStandaloneUnslop();
        session.activeView = 'grill';
        session.messages.push({
          id: 'a-' + Date.now(),
          role: 'assistant',
          content: 'Ready-for-Dev & \`/unslop\` Audit: **' + session.unslop.score + '%**.',
          timestamp: new Date().toISOString(),
          toolCalls: [{ toolName: 'run_unslop_audit', status: 'ok', summary: session.unslop.score + '%' }],
        });
        return;
      }
      if (action.type === 'edit_artifact') {
        const e = action.edit;
        let label = e.entity;
        if (e.entity === 'signal') {
          const item = s.signals.find((x) => x.id === e.id);
          if (item) { item.content = e.content; item.author = e.author; item.segment = e.segment; label = e.id; }
        } else if (e.entity === 'insight' && s.discovery) {
          const item = s.discovery.insights.find((x) => x.id === e.id);
          if (item) { item.title = e.title; item.jobToBeDone = e.jobToBeDone; if (e.severity) item.severity = e.severity; label = e.id; }
        } else if (e.entity === 'requirement' && s.requirements) {
          const item = s.requirements.requirements.find((x) => x.id === e.id);
          if (item) { item.title = e.title; item.description = e.description; if (e.priority) item.priority = e.priority; label = e.id; }
        } else if (e.entity === 'prd' && s.prd) {
          if (e.tagline !== undefined) s.prd.tagline = e.tagline;
          if (e.executiveSummary !== undefined) s.prd.executiveSummary = e.executiveSummary;
          label = 'PRD';
        } else if (e.entity === 'sdd' && s.sdd) {
          s.sdd.systemOverview = e.systemOverview;
          label = 'SDD';
        } else if (e.entity === 'task' && s.tasks) {
          const item = s.tasks.tasks.find((x) => x.id === e.id);
          if (item) { item.title = e.title; item.codingAgentPrompt = e.codingAgentPrompt; label = e.id; }
        }
        computeStandaloneUnslop();
        session.messages.push({
          id: 'a-' + Date.now(),
          role: 'assistant',
          content: 'Saved direct canvas edit to **' + label + '** and synced with agent context.',
          timestamp: new Date().toISOString(),
          toolCalls: [{ toolName: 'edit_artifact', status: 'ok', summary: 'Updated ' + label }],
        });
        return;
      }
      if (action.type === 'ingest') {
        const id = 'SIG-' + String(s.signals.length + 1).padStart(3, '0');
        s.signals.unshift({
          id,
          sourceFile: 'dashboard-input.md',
          sourceType: 'note',
          author: action.author || 'Customer',
          segment: action.segment || 'Discovery',
          content: action.content,
        });
        recomputeStandaloneTraceability();
        session.messages.push({
          id: 'a-' + Date.now(),
          role: 'assistant',
          content: 'Ingested **' + id + '** from Dashboard Mode.',
          timestamp: new Date().toISOString(),
          toolCalls: [{ toolName: 'ingest_signals', status: 'ok', summary: 'Added ' + id }],
        });
        return;
      }
      if (action.type === 'revise') {
        const stage = action.stage;
        if (stage === 'discovery' && s.discovery) {
          s.discovery.productContextSummary += ' (Revised: ' + action.feedback + ')';
        } else if (stage === 'requirements' && s.requirements) {
          s.requirements.scopeSummary += ' (Revised: ' + action.feedback + ')';
        } else if (stage === 'prd' && s.prd) {
          s.prd.executiveSummary += ' (Revised: ' + action.feedback + ')';
        } else if (stage === 'sdd' && s.sdd) {
          s.sdd.systemOverview += ' (Revised: ' + action.feedback + ')';
        } else if (stage === 'tasks' && s.tasks) {
          s.tasks.executionStrategy += ' (Revised: ' + action.feedback + ')';
        }
        if (s.critiques[stage]) {
          s.critiques[stage].overallScore = Math.min(10, Number((s.critiques[stage].overallScore + 0.4).toFixed(1)));
        }
        session.messages.push({
          id: 'a-' + Date.now(),
          role: 'assistant',
          content: 'Revised **' + stage.toUpperCase() + '** with Dashboard feedback: "' + action.feedback + '"',
          timestamp: new Date().toISOString(),
          toolCalls: [{ toolName: 'run_' + stage, status: 'ok', summary: 'Incorporated PM feedback' }],
        });
        return;
      }
      if (action.type === 'draft' || action.type === 'approve') {
        if (action.type === 'approve') {
          standalonePendingQA = null;
        }
        runStandaloneTurn(action.type === 'approve' ? 'Approve ' + action.stage : 'Proceed');
        if (standalonePendingQA && uiMode === 'dashboard') {
          runStandaloneTurn('Use recommended defaults');
        }
      }
    }

    async function bootstrap() {
      if (STANDALONE_MODE) {
        initStandaloneState(false);
        renderAll();
        return;
      }
      try {
        const res = await fetch('/api/session');
        const data = await res.json();
        session = {
          config: data.config,
          state: data.state,
          messages: data.messages,
          traceability: data.traceability,
          unslop: data.unslop || session.unslop,
          activeView: data.activeView,
        };
        updateActiveModelBadge();
      } catch (err) {
        session.messages = [{
          id: 'boot-err',
          role: 'assistant',
          content: 'Could not connect to SpecForge backend: ' + String(err),
          timestamp: new Date().toISOString(),
        }];
      }
      renderAll();
    }

    bootstrap();
  </script>
</body>
</html>
`;
}
