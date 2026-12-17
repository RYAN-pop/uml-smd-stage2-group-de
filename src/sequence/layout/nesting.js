export const FRAGMENT_TAB_CLEARANCE = 34;
export const FRAGMENT_GUARD_CLEARANCE = 50;

export function hasFragmentTopGuard(frag) {
  return Boolean(frag?.guard) || (Array.isArray(frag?.operands) && Boolean(frag.operands[0]?.guard));
}

export function getNestedTopPadding(outer, basePadding = 12) {
  return Math.max(basePadding, hasFragmentTopGuard(outer) ? FRAGMENT_GUARD_CLEARANCE : FRAGMENT_TAB_CLEARANCE);
}

export function isDirectOrContainedChild(outer, inner, outerSet, innerSet) {
  if (Object.hasOwn(inner, "parentId")) {
    return inner.parentId === outer.id;
  }
  return (
    innerSet.size > 0 &&
    outerSet.size > innerSet.size &&
    [...innerSet].every((id) => outerSet.has(id))
  );
}

// Honor explicit AST parents, including equal occurrence sets. Older K diagrams
// express nesting through strict inclusion of their message occurrence IDs.
export function encloseChildren(fragments, padding = 12) {
  const generated = fragments.filter((frame) => frame.origin === "generated");
  const seen = new Set();
  const visiting = new Set();
  const memberships = new Map(generated.map((f) => [f, new Set(f.messageIds)]));
  function visit(outer) {
    if (seen.has(outer)) return;
    if (visiting.has(outer)) throw new Error("Cyclic fragment membership at " + outer.id);
    visiting.add(outer);
    const outerSet = memberships.get(outer);
    for (const inner of generated) {
      if (inner === outer) continue;
      const innerSet = memberships.get(inner);
      const enclosing = isDirectOrContainedChild(outer, inner, outerSet, innerSet);
      if (!enclosing) continue;
      visit(inner);
      const topPadding = getNestedTopPadding(outer, padding);
      const right = Math.max(outer.x + outer.width, inner.x + inner.width + padding);
      const bottom = Math.max(outer.y + outer.height, inner.y + inner.height + padding);
      outer.x = Math.min(outer.x, inner.x - padding);
      outer.y = Math.min(outer.y, inner.y - topPadding);
      outer.width = right - outer.x;
      outer.height = bottom - outer.y;
    }
    visiting.delete(outer);
    seen.add(outer);
  }
  generated.forEach(visit);
}
