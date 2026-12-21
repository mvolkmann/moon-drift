/**
 * Hand-written type declarations for wrec 1.0.3.
 *
 * The package ships an empty `dist/wrec.d.ts`, so `tsconfig.json` maps the
 * `wrec` specifier to this file via `compilerOptions.paths`. Signatures
 * mirror the runtime API of `wrec@1.0.3` (verified against its dist source):
 *
 * - Components extend `Wrec` and declare `static properties`, `css`, `html`.
 * - `ClassName.define('element-name')` registers the custom element.
 * - Template expressions are plain JS evaluated with the component instance
 *   as `this`: text bindings (`<span>this.count</span>`), attribute bindings
 *   (`disabled="this.count === 0"`), and event handlers
 *   (`onClick="handleClick"` for a method name, or any JS expression).
 * - Property changes re-evaluate every bound expression that references them.
 * - `ref="propName"` stores the element in a property declared with
 *   `type: HTMLElement`.
 *
 * Properties declared in `static properties` exist on instances at runtime,
 * but TypeScript still needs instance-side declarations, so component
 * classes pair each entry with a `declare` field.
 */

/** Constructor functions accepted as property types. */
export type WrecPropertyType =
  | StringConstructor
  | NumberConstructor
  | BooleanConstructor
  | ArrayConstructor
  | ObjectConstructor
  | typeof HTMLElement;

export interface WrecPropertyDefinition {
  /** Runtime type; drives the default value and attribute coercion. */
  type?: WrecPropertyType;
  /** Default value (overrides the type-based default). */
  value?: unknown;
  /** Copy property changes to the matching attribute. Default: true. */
  reflect?: boolean;
  /** Throw at connect time when the matching attribute is missing. */
  required?: boolean;
  /** Expression string; the property is derived and read-only. */
  computed?: string;
  /** Allowed values for a String property. */
  values?: string[];
  /** Methods/getters whose expressions depend on this property. */
  usedBy?: string | string[];
  /** Dispatch a bubbling `change` event when the property is set. */
  dispatch?: boolean;
  /** Return an error message for an invalid value. */
  validate?: (value: unknown) => string | undefined;
}

export type WrecProperties = Record<string, WrecPropertyDefinition>;

export class Wrec extends HTMLElement {
  /** Property definitions; see WrecPropertyDefinition. */
  static properties?: WrecProperties;
  /** Component CSS (string, usually built with the `css` tag). */
  static css?: string;
  /** Component template (string, usually built with the `html` tag). */
  static html?: string;
  /** Custom element name, set by `define()`. */
  static elementName?: string;
  /** Extra identifiers available inside template expressions. */
  static context?: Record<string, unknown>;
  /** Set true for form-associated components. */
  static formAssociated?: boolean;

  /** Register the class as a custom element under `elementName`. */
  static define(elementName: string): void;
  /** camelCase property name → kebab-case attribute name. */
  static getAttrName(propertyName: string): string;
  /** kebab-case attribute name → camelCase property name. */
  static getPropName(attributeName: string): string;
  /** Attribute names observed for all declared (non-computed) properties. */
  static readonly observedAttributes: string[];

  /** Called once after the first render; safe to touch the shadow DOM. */
  ready(): void;
  /** Called after any property change (attribute-driven or JS-driven). */
  propertyChangedCallback(name: string, oldValue: unknown, newValue: unknown): void;
  /** Custom-element lifecycle hooks (wrec drives rendering around these). */
  connectedCallback(): void;
  disconnectedCallback(): void;
  attributeChangedCallback(
    name: string,
    oldValue: string | null,
    newValue: string | null,
  ): void;
  /** Dispatch a bubbling, composed CustomEvent carrying `detail`. */
  dispatch(type: string, detail?: unknown): boolean;
  /** Set several properties with a single batched re-render. */
  batchSet(entries: Record<string, unknown>): void;
  /** CSS fragment: `display: none` when the value is null/undefined. */
  displayIfSet(value: unknown, display?: string): string;
}

/** Tagged template for component templates; enables expression bindings. */
export function html(strings: TemplateStringsArray, ...values: unknown[]): string;

/** Tagged template for component CSS; enables reactive custom properties. */
export function css(strings: TemplateStringsArray, ...values: unknown[]): string;

/** Create an element, optionally setting attributes and innerHTML. */
export function createElement(
  tag: string,
  attributes?: Record<string, string>,
  innerHTML?: string,
): HTMLElement;
