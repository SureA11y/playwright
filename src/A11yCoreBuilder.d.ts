import type { Page, BrowserContext, ElementHandle, Frame } from 'playwright';
import type * as Core from '@surea11y/core';

// The result shapes are @surea11y/core's own types (shipped with it since
// 1.9.0, and checked there against real scan results), so they follow the
// engine instead of a copy of its docs. This file only adds what the
// binding puts on top: `elementHandle` on an occurrence with
// .elementRef(true), `screenshot` with .screenshots(), and the
// { topFrame, frames } shape of .frames(true).
// Every name this file exported before is still exported.

import type {
  Outcome,
  OutcomeNormalized,
  Severity,
  Confidence,
  RuleType,
  LocaleResolution,
  RenderingEnvironment,
  EngineInfo,
  NormativeMapping,
  VisibilityFilter,
  Uncertainty,
  UncertaintyCode,
  Margin,
  MarginDeclaration,
  ContextMatch,
  CompositeResult,
  Lean,
  HowToCheck
} from '@surea11y/core';

export type {
  Outcome,
  OutcomeNormalized,
  Severity,
  Confidence,
  RuleType,
  LocaleResolution,
  RenderingEnvironment,
  EngineInfo,
  NormativeMapping,
  VisibilityFilter,
  Uncertainty,
  UncertaintyCode,
  Margin,
  MarginDeclaration,
  ContextMatch,
  CompositeResult,
  Lean,
  HowToCheck
};

/**
 * What analyze() rejects with when @surea11y/core refuses its input, with
 * the engine's `code`: `INVALID_RUN_ONLY` (withRules()/withTags() named no
 * rule or tag it knows), `INVALID_CONTEXT_SELECTOR` (an include() selector
 * the browser can't parse; `selector` names it), `INVALID_ENGINE_OPTIONS`
 * (an option `strictOptions: true` rejects) or `PAGE_BUILTINS_BROKEN` (the
 * page's scripts broke a JavaScript built-in the engine relies on).
 */
export { EngineError } from '@surea11y/binding-base';
export type {
  EngineErrorCode,
  PackLike,
  WcagVersion,
  WcagLevel,
  WcagLevelInput,
  PlannedCheck,
  PlannedCriterion,
  ScreenshotOptions,
  ScreenshotSkip,
  ScreenshotBox,
  OccurrenceScreenshot,
  LocatedAnnouncement,
  ReviewGroup
} from '@surea11y/binding-base';
import type {
  LocatedAnnouncement,
  ReviewGroup,
  PackLike,
  WcagVersion,
  WcagLevelInput,
  ScanGap,
  ScanNote,
  PlannedCheck,
  PlannedCriterion,
  ScreenshotOptions,
  OccurrenceScreenshot
} from '@surea11y/binding-base';

export type Category = Core.RuleMeta['category'];
export type LocaleResolutionReason = Core.LocaleResolution['reason'];
export type CheckResultMeta = Core.RuleMeta;
export type CompositeResultDetails = Core.CompositeResult['data']['details'];

export interface Occurrence extends Core.Occurrence {
  /** With .conditions(): the conditions it was found under, 'default' for the page as it was. */
  conditions?: string[];
  /**
   * Only present when `.elementRef(true)` was used. `null` when this
   * occurrence has no single resolvable target element (e.g. `selector` was
   * `""`, or a shadow host on the way is gone) -- see A11yCoreBuilder#elementRef.
   */
  elementHandle?: ElementHandle | null;
  /**
   * Only present when `.screenshots()` was used and this occurrence's own
   * outcome is one it pictures: the picture, or why there is none. The
   * occurrences about the same element share one object.
   */
  screenshot?: OccurrenceScreenshot;
}

export interface CheckResult extends Omit<Core.CheckResult, 'occurrences'> {
  occurrences: Occurrence[];
}

/** surea11y's native top-level result shape -- see docs/OUTPUT_SCHEMA.md. */
export interface A11yCoreResult extends Omit<Core.ScanResult, 'checksResults'> {
  /** With .conditions(): each scan's condition ('default' first) and environment. */
  conditionRuns?: Array<{ condition: string; environment: Record<string, unknown> | null }>;
  checksResults: CheckResult[];
}

/** A sub-frame that couldn't be scanned (detached, navigated away, or sandboxed). */
export interface A11yCoreFrameError {
  url: string | null;
  error: string;
}

/** Returned by analyze() when .frames(true) is enabled, instead of a single A11yCoreResult. */
export interface A11yCoreMultiFrameResult {
  topFrame: A11yCoreResult;
  frames: Array<A11yCoreResult | A11yCoreFrameError>;
}

/**
 * A runtime-registered rule descriptor for `.withCustomRules()` -- the same
 * shape as an internal surea11y rule module's own export (see surea11y's
 * docs/ENGINE_OPTIONS.md). `runInPage`/`applicability` may be passed as
 * either a real function or a function-source string -- `.withCustomRules()`
 * converts a live function to its source string for you, since it must
 * cross a page.evaluate() JSON boundary that cannot carry a live Function
 * reference.
 */
export interface CustomRuleDescriptor {
  id: string;
  meta?: {
    title?: string;
    description?: string;
    tags?: string[];
    defaultSeverity?: Severity;
    defaultConfidence?: Confidence;
    [key: string]: unknown;
  };
  runInPage: ((ctx: unknown) => unknown) | string;
  applicability?: ((ctx: unknown) => boolean) | string;
  data?: Record<string, unknown>;
}

export class A11yCoreBuilder {
  /**
   * @param opts.page A Playwright Page, already navigated to and settled at
   *   the URL to scan -- this class does not navigate for you.
   */
  constructor(opts: { page: Page; url?: string });

  /**
   * Installs @surea11y/core's opt-in internals hook on a Page, or on a
   * BrowserContext for every page it opens, so a scan can read names,
   * states and roles web components set through a private ElementInternals.
   * Call it before page.goto(): it runs before the page's scripts in every
   * frame and after each navigation.
   */
  static installInternalsHook(pageOrContext: Page | BrowserContext): Promise<void>;

  /**
   * Installs @surea11y/core's opt-in listener hook on a Page, or on a
   * BrowserContext for every page it opens, so the keyboard rules see the
   * event listeners the page adds from script. Call it before page.goto().
   * Needs @surea11y/core 1.14.0 or later.
   */
  static installListenerHook(pageOrContext: Page | BrowserContext): Promise<void>;

  /**
   * Installs @surea11y/core's opt-in live-region hook on a Page, or on a
   * BrowserContext for every page it opens, which records what its live
   * regions are given. Call it before page.goto(). Needs @surea11y/core
   * 1.14.0 or later.
   */
  static installLiveRegionHook(pageOrContext: Page | BrowserContext): Promise<void>;

  /**
   * What `page`'s live regions were given since it loaded, in order, each
   * region named by its selector; null without the live-region hook. Texts
   * given to a region behind an open modal dialog only with
   * `includeBehindModal: true`.
   */
  static announcements(page: Page, options?: { includeBehindModal?: boolean }): Promise<LocatedAnnouncement[] | null>;

  /** Scope the scan to one region. Call multiple times for a multi-region union. */
  include(selector: string): this;
  /**
   * Skip elements matching this selector anywhere in the scanned scope.
   * With `opts.rules`, scopes the exclusion to just the named rule ID(s)
   * instead of globally -- on top of, not instead of, any global exclusions
   * from other `.exclude(selector)` calls.
   */
  exclude(selector: string, opts?: { rules?: string | string[] }): this;
  /** Only run rules carrying at least one of these tags. */
  withTags(tags: string | string[]): this;
  /** Never run rules carrying any of these tags (applied after withTags). */
  disableTags(tags: string | string[]): this;
  /** Only run these specific rule IDs (accepts with or without the `a11ycore-` prefix). */
  withRules(ruleIds: string | string[]): this;
  /** Never run these specific rule IDs (applied after withRules). */
  disableRules(ruleIds: string | string[]): this;
  /**
   * Run the rules for a WCAG conformance target: `withWcag('2.2', 'AA')`
   * runs those of WCAG 2.2's A and AA criteria. withTags()/withRules() add
   * to them. A later call replaces the target.
   */
  withWcag(version: WcagVersion | 2.0 | 2.1 | 2.2, level?: WcagLevelInput): this;
  /** Also run the best-practice rules, those that name no WCAG criterion. */
  withBestPractices(enabled?: boolean): this;
  /**
   * How withRules() and withTags() combine when both are given: 'and' (the
   * default) runs the rules matching both, 'or' those matching either. A
   * later call replaces the mode.
   */
  includeMode(mode: 'and' | 'or'): this;
  /**
   * The WCAG level of the criteria the scan reports, without changing which
   * rules run: `.withRules('contrast-computable').wcagLevel('AA')` reports
   * 1.4.3 and not 1.4.6. Any case; null clears it. A later call replaces it.
   */
  wcagLevel(level: WcagLevelInput | null): this;
  /**
   * Where analyze() sends each scan gap instead of console.warn: called once
   * per gap, with the result of the frame it came from, and once per scan
   * for each of the internals-hook and listener-hook notes (tell them apart
   * by `kind`). `() => {}`
   * silences them, `null` goes back to console.warn. A later call replaces it.
   */
  logger(fn: ((entry: ScanGap | ScanNote, result: A11yCoreResult) => void) | null): this;
  /** Merge arbitrary engineOptions (locale, contrast.mode, policyContract, ...). */
  options(partialEngineOptions: Record<string, unknown>): this;
  /** Register one or more custom rules for just this scan. Call multiple times to accumulate. */
  withCustomRules(rules: CustomRuleDescriptor | CustomRuleDescriptor[]): this;
  /**
   * Packs from `@surea11y/core/pack` (core 1.11 or later): registered in each
   * frame before the scan, and named in `engineOptions.packs`.
   */
  withPacks(packs: PackLike | PackLike[]): this;
  /** Post-filter checksResults down to only the given outcomes. */
  reportOnly(outcomes: Outcome | Outcome[]): this;
  /**
   * For a gate that fails only on `fail`: leaves out the built-in rules core documents as never
   * failing (@surea11y/core 1.19 and @surea11y/binding-base 1.9 and later), with the same fails. Not for
   * reports: their criteria read as not evaluated and their cantTell findings are gone.
   */
  failGate(enabled?: boolean): this;
  /** Opt in to also scanning every sub-frame on the page (including cross-origin iframes). */
  frames(enabled?: boolean): this;
  /**
   * Also scan the page under each condition after scanning it as it is
   * (@surea11y/binding-base 1.6.0): a color scheme, a viewport width, or
   * both. analyze() returns one merged result: a rule's outcome is its worst
   * across the scans, each occurrence lists the `conditions` it appeared
   * under, and `conditionRuns` gives each scan's environment. The viewport
   * and scheme are put back afterwards. Not combined with frames(true) yet.
   */
  conditions(list: ReadonlyArray<ScanCondition> | null): this;
  /** Opt in to resolving each fail/cantTell occurrence's selector to a live ElementHandle. */
  elementRef(enabled?: boolean): this;
  /**
   * Opt in to a picture of each element the scan flags, on its occurrences'
   * `screenshot` field: a Buffer, or a file in `dir`. `false` turns them
   * off. Throws a TypeError with code 'INVALID_ENGINE_OPTIONS' for an option
   * it can't use.
   */
  screenshots(options?: ScreenshotOptions | boolean): this;
  /**
   * Fetch, from Node, the style sheets the page can't read (another origin's)
   * and give core their text, so checks that read the CSS can check them. On
   * by default; needs @surea11y/core 1.14.0 or later.
   */
  fetchStyleSheets(enabled?: boolean): this;
  /** The rules this scan will run, worked out in Node with no page (@surea11y/core 1.12.0 and later). */
  plannedChecks(): PlannedCheck[];
  /** The criteria this scan will report in rulesResults, worked out in Node with no page. */
  plannedCriteria(): PlannedCriterion[];

  /**
   * Runs the scan. Returns { topFrame, frames } instead of a single result
   * when .frames(true) was used. Rejects with an EngineError when the engine
   * refuses its input (see EngineError).
   */
  analyze(): Promise<A11yCoreResult | A11yCoreMultiFrameResult>;
}

/**
 * Formats a scan result, or its checksResults array, into a short,
 * human-readable block -- one entry per occurrence, not per rule, located
 * through its shadow hosts (`host >>> selector`). Meant for an assertion
 * library's failure-message parameter, e.g.
 * `expect(results.checksResults, formatFailures(results)).toEqual([])`.
 * Given the whole result, it also lists what the scan left out
 * (getScanGaps()) and ends with the @surea11y/core release that produced
 * it. Occurrences are listed in the order a review takes: failures, then
 * questions that likely fail, likely pass, and are open, each question
 * with its lean. `outcomes` narrows by outcome or review group,
 * `howToCheck: true` adds each question's steps. Throws a TypeError for a
 * frames(true) result: format `topFrame` and each frame on its own.
 * Deliberately framework-agnostic -- no dependency on any particular
 * `expect` implementation.
 */
export function formatFailures(
  input: A11yCoreResult | ReadonlyArray<CheckResult>,
  opts?: { outcomes?: Array<Outcome | ReviewGroup>; howToCheck?: boolean; failOnSeverity?: Severity }
): string;

/** The four severities, least to most severe (@surea11y/binding-base 1.6.0 and later). */
export const SEVERITIES: ReadonlyArray<Severity>;

/**
 * The failing rule results that should fail a test: every `fail`, or with
 * `failOnSeverity` only those whose severity is that level or above, as
 * `surea11y scan --fail-on-severity` counts them. `fail` keeps its meaning;
 * the level only picks which failures stop the test. Throws a TypeError for
 * a level that is not a severity. From @surea11y/binding-base 1.6.0.
 */
export function getGatingFailures(
  input: A11yCoreResult | ReadonlyArray<CheckResult>,
  opts?: { failOnSeverity?: Severity }
): CheckResult[];


/**
 * What a scan result says it left out, which its checksResults alone would
 * pass over as clean: an include() scope that matched no element
 * (`context-not-found`, nothing was scanned), some include() selectors that
 * matched nothing (`context-partly-not-found`), each custom rule that did
 * not run (`custom-rule-skipped`), each pack that did not run
 * (`pack-skipped`), and each profile a scan of several did not run
 * (`profile-not-run`). Each gap has a `message`. Throws a
 * TypeError for a frames(true) result: call it on `topFrame` and on each
 * scanned frame.
 */
export { getScanGaps, formatOccurrenceLocation } from '@surea11y/binding-base';
export type { ScanGap, OccurrenceLocation } from '@surea11y/binding-base';

/**
 * How the page was scanned, which a gap doesn't cover: `forced-colors` when
 * the page was shown in forced colors, `internals-hook` when the scan
 * asked about web components it could have read with the internals hook,
 * `listener-hook` when it asked about click or pointer handlers whose
 * keyboard equivalent the listener hook would have let it see, and
 * `live-region-hook` when it judged live regions the live-region hook would
 * have let it see.
 */
export { getScanNotes } from '@surea11y/binding-base';
export type { ScanNote } from '@surea11y/binding-base';

/** A condition to scan the page under with .conditions(). */
export interface ScanCondition {
  colorScheme?: 'light' | 'dark';
  /** The viewport's width in CSS pixels; its height is kept. */
  width?: number;
}
