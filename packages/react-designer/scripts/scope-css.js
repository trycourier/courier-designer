import postcss from "postcss";
import selectorParser from "postcss-selector-parser";

/**
 * Where the designer renders. `.theme-container` is the root every editor
 * mounts in (ThemeProvider, which also holds its toasts). `data-courier-portal`
 * marks the designer's own tooltips, popovers and menus, which can render
 * outside that root. It is the designer's marker, not the libraries' own
 * (`data-tippy-root`, `data-radix-popper-content-wrapper`), so the host's
 * tooltips and popovers stay untouched.
 */
export const SCOPE_ROOTS = [".theme-container", "[data-courier-portal]"];

const isDocumentRoot = (node) =>
  (node.type === "tag" && ["html", "body"].includes(node.value.toLowerCase())) ||
  (node.type === "pseudo" && [":root", ":host"].includes(node.value.toLowerCase()));

const isPseudoElement = (node) =>
  node.type === "pseudo" &&
  (node.value.startsWith("::") || [":before", ":after"].includes(node.value.toLowerCase()));

const KEYFRAME_PREFIX = "courier-";

const whereNode = (list) => selectorParser().astSync(`:where(${list})`).first.first;

/** Classes only the editor canvas carries; it always renders inside `.theme-container`. */
const EDITOR_CLASSES = ["ProseMirror", "tiptap"];
const isEditorClass = (node) => node.type === "class" && EDITOR_CLASSES.includes(node.value);

/** Insert `scope` into the compound that `anchor` belongs to, ahead of any pseudo-element. */
const attachToCompound = (selector, anchor, scope) => {
  const nodes = selector.nodes;
  const index = nodes.indexOf(anchor);
  let end = index;
  while (end + 1 < nodes.length && nodes[end + 1].type !== "combinator") end += 1;
  const compound = nodes.slice(index, end + 1);
  // Whitespace around a node is stored on the node, so the scope takes over
  // the spacing of whatever it lands next to: `, ::before` must not become
  // `, :where(...) ::before`, which would add a descendant step.
  const pseudoElement = compound.find(isPseudoElement);
  if (pseudoElement) {
    scope.spaces.before = pseudoElement.spaces.before;
    pseudoElement.spaces.before = "";
    selector.insertBefore(pseudoElement, scope);
  } else {
    const last = nodes[end];
    scope.spaces.after = last.spaces.after;
    last.spaces.after = "";
    selector.insertAfter(last, scope);
  }
};

/**
 * Confine a stylesheet to the designer.
 *
 * Every selector's subject (the element it styles) must be a root or sit
 * inside one, so the reset, the `--tw-*` defaults and the element rules no
 * longer reach the host page. A rule for the document itself (`html`, `body`,
 * `:root`, `:host`) moves onto the roots, where it is inherited by the editor
 * as it was from the page.
 *
 * The scope is added with `:where()`, so no selector gains specificity and the
 * host's own rules still win wherever they target the same element.
 */
export const scopeCss = (css, roots = SCOPE_ROOTS) => {
  const onRoots = whereNode(roots.join(", "));
  const insideRoots = whereNode(roots.flatMap((root) => [root, `${root} *`]).join(", "));
  const inEditorRoot = whereNode(`${roots[0]} *`);

  const transform = selectorParser((selectors) => {
    selectors.each((selector) => {
      const nodes = selector.nodes;
      let subjectStart = 0;
      nodes.forEach((node, index) => {
        if (node.type === "combinator") subjectStart = index + 1;
      });
      const subject = nodes.slice(subjectStart);

      if (subject.length === 1 && subjectStart === 0 && isDocumentRoot(subject[0])) {
        subject[0].replaceWith(onRoots.clone());
        return;
      }

      // Editor content: tie the editor element itself to the designer. That
      // keeps every rule under it (tens of thousands of selectors, from the
      // nested editor stylesheet) to one short addition, and still matches
      // only inside the designer, since the rule's subject is that element or
      // sits in it.
      const editorNode = nodes.find(isEditorClass);
      if (editorNode) {
        attachToCompound(selector, editorNode, inEditorRoot.clone());
        return;
      }

      attachToCompound(selector, subject[0], insideRoots.clone());
    });
  });

  const root = postcss.parse(css);
  const isDocumentRule = (rule) =>
    rule.selectors.every((sel) =>
      ["html", "body", ":root", ":host"].includes(sel.trim().toLowerCase())
    );

  root.walkRules((rule) => {
    const parent = rule.parent;
    if (parent && parent.type === "atrule" && /keyframes$/i.test(parent.name)) return;
    const documentRule = isDocumentRule(rule);
    rule.selector = transform.processSync(rule.selector);
    // `html` and `body` both land on the roots, and two kinds of declaration
    // would then do something they never did in a page:
    // - `inherit`: in a page `body` inherits what `html` set (preflight's
    //   `body { line-height: inherit }`). On the same element it reaches past
    //   the designer to the host and undoes the `html` value.
    // - `var(...)`: the theme variables are declared on `.theme-container`,
    //   so on `body` they resolve to nothing (`body { color:
    //   var(--foreground) }` has no effect). On the root they would resolve
    //   and repaint the designer's background and text colour.
    // Both are dropped, so the designer looks the same with either stylesheet
    // (except that it keeps its own font instead of inheriting the page's).
    if (documentRule) {
      rule.walkDecls((decl) => {
        const value = decl.value.trim().toLowerCase();
        if (value === "inherit" || value.includes("var(")) decl.remove();
      });
      if (rule.nodes.length === 0) rule.remove();
    }
  });

  // Keyframes are global names too: a host page with its own `fadeIn` or
  // `pop` would clash with (and, loaded earlier, lose to) the designer's. Give
  // each one the `courier-` prefix and point every animation at the new name.
  // Code that sets an animation inline reads the name from a custom property
  // (`var(--courier-animation-<name>, <name>)`), declared here on the roots,
  // so it follows the rename while `styles.css` keeps the bare name.
  const renamed = new Map();
  root.walkAtRules(/keyframes$/i, (atRule) => {
    const name = atRule.params.trim();
    if (name.startsWith(KEYFRAME_PREFIX)) return;
    renamed.set(name, `${KEYFRAME_PREFIX}${name}`);
    atRule.params = `${KEYFRAME_PREFIX}${name}`;
  });
  if (renamed.size > 0) {
    root.walkDecls(/^(-webkit-)?animation(-name)?$/i, (decl) => {
      decl.value = decl.value.replace(
        /(^|[\s,])([A-Za-z_][\w-]*)(?=$|[\s,])/g,
        (match, before, token) => (renamed.has(token) ? `${before}${renamed.get(token)}` : match)
      );
    });
    const names = postcss.rule({ selector: `:where(${roots.join(", ")})` });
    for (const [name, next] of renamed) {
      names.append(postcss.decl({ prop: `--courier-animation-${name}`, value: next }));
    }
    root.append(names);
  }

  // Rules that collapse to the same scoped selector (`html, :host`) are fine to
  // repeat; dedupe within a rule so the output stays readable.
  root.walkRules((rule) => {
    if (rule.selectors.length > 1) rule.selectors = [...new Set(rule.selectors)];
  });

  return `/* Scoped build: every rule applies only inside the designer. See README "Styles". */\n${root.toString()}`;
};
