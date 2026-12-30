"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import type { FamilyMember, Memorial } from "@/lib/types";
import {
  buildFamilyTreeLayout,
  treeHasContent,
  type SiblingSlot,
  type SubtreeNode,
  type TreePerson,
  type ParentPair,
} from "@/lib/family-tree-builder";
import {
  FAMILY_TREE_PAGE_CONTENT_PX,
  FAMILY_TREE_PAPER_OPTIONS,
  familyTreePageCss,
  fitScale,
  type FamilyTreeOrientation,
  type FamilyTreePaper,
} from "@/lib/family-tree-print";
import { formatLifeDates } from "@/lib/utils";

type NodeVariant =
  | "default"
  | "memorial"
  | "memorial-partner"
  | "sibling"
  | "sibling-partner";

type NodeSize =
  | "sm"
  | "md"
  | "lg"
  | "child"
  | "grandchild"
  | "great-grandchild";

type PersonNodeProps = {
  person: TreePerson;
  variant?: NodeVariant;
  size?: NodeSize;
  interactive?: boolean;
  selected?: boolean;
  onClick?: (personId: string) => void;
};

type FamilyTreeUi = {
  selectedId?: string | null;
  selectedIds: string[];
  highlightedIds: string[];
  interactiveHint: string;
  dimUnselected: boolean;
};

const FamilyTreeUiContext = createContext<FamilyTreeUi>({
  selectedIds: [],
  highlightedIds: [],
  interactiveHint: "Click to edit",
  dimUnselected: false,
});

function useTreeTileState(personId: string, selected?: boolean) {
  const ui = useContext(FamilyTreeUiContext);
  const isSelected =
    Boolean(selected) ||
    ui.selectedId === personId ||
    ui.selectedIds.includes(personId);
  const isHighlighted = ui.highlightedIds.includes(personId);
  const isDimmed =
    ui.dimUnselected &&
    ui.highlightedIds.length > 0 &&
    !isSelected &&
    !isHighlighted;
  return { isSelected, isHighlighted, isDimmed, hint: ui.interactiveHint };
}

function partnerVariant(variant: NodeVariant): NodeVariant {
  if (variant === "memorial") return "memorial-partner";
  if (variant === "sibling") return "sibling-partner";
  return "default";
}

/** Prefer அமரர் when the name is in Tamil script; otherwise English "Late". */
function deceasedHonorific(name: string): string {
  return /[\u0B80-\u0BFF]/.test(name) ? "அமரர்" : "Late";
}

function PersonNode({
  person,
  variant = person?.isMemorial ? "memorial" : "default",
  size = variant === "memorial" || variant === "memorial-partner"
    ? "lg"
    : variant === "sibling" || variant === "sibling-partner"
      ? "md"
      : "sm",
  interactive,
  selected,
  onClick,
}: PersonNodeProps) {
  const tile = useTreeTileState(person?.id ?? "", selected);
  if (!person) return null;

  const name = person.fullName?.trim() || "Unknown";

  const baseClass = [
    "family-tree-node",
    `family-tree-node--${variant}`,
    `family-tree-node--${size}`,
    interactive ? "family-tree-node--interactive" : "",
    tile.isSelected ? "family-tree-node--selected" : "",
    tile.isHighlighted ? "family-tree-node--highlighted" : "",
    tile.isDimmed ? "family-tree-node--dimmed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const avatarClass = [
    "family-tree-node__avatar",
    `family-tree-node__avatar--${variant}`,
    `family-tree-node__avatar--${size}`,
  ].join(" ");

  const inner = (
    <>
      {person.photoUrl ? (
        <div className={avatarClass}>
          <Image
            src={person.photoUrl}
            alt={name}
            width={72}
            height={72}
            className="h-full w-full object-cover"
            unoptimized
          />
        </div>
      ) : (
        <div className={avatarClass}>{name.charAt(0).toUpperCase()}</div>
      )}
      {!person.isLiving && (
        <span className="family-tree-node__memory family-tree-node__memory--top">
          {deceasedHonorific(name)}
        </span>
      )}
      <p className="family-tree-node__name">{name}</p>
      <p className="family-tree-node__label">{person.relationshipLabel ?? ""}</p>
      {interactive && (
        <span className="family-tree-node__hint">{tile.hint}</span>
      )}
      {!interactive && !person.isLiving && person.linkedMemorialSlug && (
        <span className="family-tree-node__hint">Open memorial</span>
      )}
    </>
  );

  if (interactive && onClick) {
    return (
      <button
        type="button"
        className={baseClass}
        onClick={() => onClick(person.id)}
        aria-label={`${name} — ${tile.hint}`}
      >
        {inner}
      </button>
    );
  }

  if (!person.isLiving && person.linkedMemorialSlug) {
    return (
      <Link
        href={`/memorial/${person.linkedMemorialSlug}`}
        className={baseClass}
        aria-label={`${name} — open memorial`}
      >
        {inner}
      </Link>
    );
  }

  return <div className={baseClass}>{inner}</div>;
}

function HorizontalLink({ prominent }: { prominent?: boolean }) {
  return (
    <div
      className={`family-tree-h-link ${prominent ? "family-tree-h-link--prominent" : ""}`}
      aria-hidden
    />
  );
}

function VerticalStem({ short }: { short?: boolean }) {
  return (
    <div
      className={`family-tree-v-stem mx-auto ${short ? "h-5" : "h-8 sm:h-10"}`}
      aria-hidden
    />
  );
}

function CoupleRow({
  left,
  right,
  leftVariant = "default",
  rightVariant,
  size,
  interactive,
  selectedId,
  onTileClick,
}: {
  left: TreePerson;
  right: TreePerson | null;
  leftVariant?: NodeVariant;
  rightVariant?: NodeVariant;
  size?: NodeSize;
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
}) {
  const resolvedRightVariant = rightVariant ?? partnerVariant(leftVariant);

  const nodeProps = (
    person: TreePerson,
    variant: NodeVariant
  ): PersonNodeProps => ({
    person,
    variant,
    size,
    interactive,
    selected: selectedId === person.id,
    onClick: onTileClick,
  });

  return (
    <div className="family-tree-couple-row flex items-center justify-center">
      <PersonNode {...nodeProps(left, leftVariant)} />
      {right && (
        <>
          <HorizontalLink
            prominent={
              leftVariant === "memorial" || leftVariant === "sibling"
            }
          />
          <PersonNode {...nodeProps(right, resolvedRightVariant)} />
        </>
      )}
    </div>
  );
}

function ParentPairRow({
  label,
  pair,
  interactive,
  selectedId,
  onTileClick,
}: {
  label: string;
  pair: ParentPair;
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
}) {
  if (!pair.father && !pair.mother) return null;

  const nodeProps = (person: TreePerson): PersonNodeProps => ({
    person,
    variant: "default",
    size: "sm",
    interactive,
    selected: selectedId === person.id,
    onClick: onTileClick,
  });

  return (
    <div className="flex flex-col items-center">
      <p className="mb-2 text-center text-[10px] font-medium uppercase tracking-wider text-stone-400 sm:text-xs">
        {label}
      </p>
      <div className="flex items-center justify-center">
        {pair.father ? (
          <PersonNode {...nodeProps(pair.father)} />
        ) : (
          <div className="family-tree-placeholder" aria-hidden />
        )}
        {pair.father && pair.mother && <HorizontalLink />}
        {pair.mother ? (
          <PersonNode {...nodeProps(pair.mother)} />
        ) : (
          <div className="family-tree-placeholder" aria-hidden />
        )}
      </div>
    </div>
  );
}

function pairHasParents(pair: ParentPair) {
  return pair.father != null || pair.mother != null;
}

/** Stem from parents down to the sibling/person connector bar. */
function PedigreeConnector({ childCount }: { childCount: number }) {
  if (childCount <= 0) return null;
  return (
    <div
      className={`family-tree-pedigree ${
        childCount === 1 ? "family-tree-pedigree--single" : ""
      }`}
      aria-hidden
    >
      <div className="family-tree-pedigree__stem" />
    </div>
  );
}

function PedigreeChild({ children }: { children: ReactNode }) {
  return <div className="family-tree-pedigree__child">{children}</div>;
}

/**
 * Kids row with a horizontal rail measured from the first child's centre
 * to the last child's centre (percentage insets miss wide end columns).
 */
/** Active visual scale factor (transform or zoom) on `.family-tree-inner`. */
function getInnerScale(el: HTMLElement): number {
  const inner = el.closest(".family-tree-inner") as HTMLElement | null;
  if (!inner) return 1;
  const dataScale = Number(inner.dataset.treeScale);
  if (Number.isFinite(dataScale) && dataScale > 0 && dataScale < 1) {
    return dataScale;
  }
  const zoomVal = Number(inner.style.zoom);
  if (Number.isFinite(zoomVal) && zoomVal > 0 && zoomVal < 1) {
    return zoomVal;
  }
  if (inner.offsetWidth > 0) {
    const ratio = inner.getBoundingClientRect().width / inner.offsetWidth;
    if (Number.isFinite(ratio) && ratio > 0.05 && Math.abs(ratio - 1) > 0.01) {
      return ratio;
    }
  }
  return 1;
}

function PedigreeKidsRow({
  childCount,
  className,
  showRail = true,
  children,
}: {
  childCount: number;
  className: string;
  /** When false (e.g. no parents row), skip the horizontal connector. */
  showRail?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [rail, setRail] = useState<{ left: number; width: number } | null>(
    null
  );

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || !showRail || childCount < 2) {
      setRail(null);
      return;
    }

    /** Blood child = left person in the couple row (not the couple midpoint). */
    const bloodChild = (kid: HTMLElement): HTMLElement => {
      const couple = kid.querySelector<HTMLElement>(
        ":scope .family-tree-couple-row"
      );
      return (
        couple?.querySelector<HTMLElement>(":scope > .family-tree-node") ??
        kid.querySelector<HTMLElement>(":scope .family-tree-node") ??
        kid
      );
    };

    const anchorCenter = (
      kid: HTMLElement,
      rootRect: DOMRect,
      scale: number
    ) => {
      const rect = bloodChild(kid).getBoundingClientRect();
      return (rect.left + rect.width / 2 - rootRect.left) / scale;
    };

    const measure = () => {
      const kids = root.querySelectorAll<HTMLElement>(
        ":scope > .family-tree-pedigree__child, :scope > .family-tree-descent__child"
      );
      if (kids.length < 2) {
        setRail(null);
        return;
      }
      const rootRect = root.getBoundingClientRect();
      // Print prep hides this node (display:none) → width 0. Keep the last
      // good rail so the PDF does not lose horizontal connectors.
      if (rootRect.width < 8) return;
      const scale = getInnerScale(root);

      // Drop stems sit over each blood child (spouse sits beside, no drop).
      kids.forEach((kid) => {
        const blood = bloodChild(kid);
        const kidRect = kid.getBoundingClientRect();
        const bloodRect = blood.getBoundingClientRect();
        const dropX =
          (bloodRect.left + bloodRect.width / 2 - kidRect.left) / scale;
        kid.style.setProperty("--ft-drop-x", `${dropX}px`);
      });

      const left = anchorCenter(kids[0], rootRect, scale);
      const right = anchorCenter(kids[kids.length - 1], rootRect, scale);
      const width = Math.max(0, right - left);
      if (width < 1) return;
      setRail({ left, width });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    Array.from(root.children).forEach((child) => {
      if (!(child instanceof HTMLElement)) return;
      ro.observe(child);
      // Watch the blood-child tile so name/width changes re-anchor the rail.
      const blood = bloodChild(child);
      if (blood !== child) ro.observe(blood);
    });
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [childCount, children, showRail]);

  return (
    <div ref={ref} className={className}>
      {rail && rail.width > 0 ? (
        <span
          className="family-tree-pedigree__rail"
          style={{ left: rail.left, width: rail.width }}
          aria-hidden
        />
      ) : null}
      {children}
    </div>
  );
}

const SIBLING_NODE_SELECTOR =
  ".family-tree-node--sibling, .family-tree-node--sibling-partner";

/**
 * Make every sibling / sibling-partner tile the same size as the largest
 * one in this lineage row (memorial + partner sides together).
 */
function useEqualSiblingFrames(fingerprint: string) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;

    const clearEqualized = () => {
      root.classList.remove("family-tree-siblings--equalized");
      root.style.removeProperty("--ft-sibling-w");
      root.style.removeProperty("--ft-sibling-h");
    };

    const measure = () => {
      // Keep the 100% equalized frame sizes when the tree is zoomed out.
      if (getInnerScale(root) < 0.99) return;
      clearEqualized();
      void root.offsetWidth;

      const nodes = root.querySelectorAll<HTMLElement>(SIBLING_NODE_SELECTOR);
      if (nodes.length < 2) return;

      let maxW = 0;
      let maxH = 0;
      nodes.forEach((node) => {
        const nameEl = node.querySelector<HTMLElement>(
          ".family-tree-node__name"
        );
        const labelEl = node.querySelector<HTMLElement>(
          ".family-tree-node__label"
        );
        const style = getComputedStyle(node);
        const padX =
          parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
        const borderX =
          parseFloat(style.borderLeftWidth) +
          parseFloat(style.borderRightWidth);
        const contentW = Math.max(
          nameEl?.scrollWidth ?? 0,
          labelEl?.scrollWidth ?? 0,
          0
        );
        // Content + padding + border, with a small buffer so the last letter
        // (e.g. “…m” in Thangavelayutham) never drops to the next line.
        const w = Math.max(
          contentW + padX + borderX + 6,
          node.scrollWidth,
          node.getBoundingClientRect().width
        );
        const h = Math.max(
          node.scrollHeight,
          node.getBoundingClientRect().height
        );
        maxW = Math.max(maxW, w);
        maxH = Math.max(maxH, h);
      });
      if (maxW <= 0 || maxH <= 0) return;

      root.style.setProperty("--ft-sibling-w", `${Math.ceil(maxW)}px`);
      root.style.setProperty("--ft-sibling-h", `${Math.ceil(maxH)}px`);
      root.classList.add("family-tree-siblings--equalized");
    };

    const ro = new ResizeObserver(() => {
      // Disconnect while measuring so equalize size changes don't loop.
      ro.disconnect();
      measure();
      ro.observe(root);
      root
        .querySelectorAll<HTMLElement>(SIBLING_NODE_SELECTOR)
        .forEach((node) => ro.observe(node));
    });

    measure();
    ro.observe(root);
    root
      .querySelectorAll<HTMLElement>(SIBLING_NODE_SELECTOR)
      .forEach((node) => ro.observe(node));
    window.addEventListener("resize", measure);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
      clearEqualized();
    };
  }, [fingerprint]);

  return ref;
}

function SiblingMiniNode({
  person,
  isSpouse = false,
  interactive,
  selected,
  onTileClick,
}: {
  person: TreePerson;
  isSpouse?: boolean;
  interactive?: boolean;
  selected?: boolean;
  onTileClick?: (personId: string) => void;
}) {
  const tile = useTreeTileState(person.id, selected);
  const baseClass = `ft-mini-card ${
    isSpouse ? "ft-mini-card--spouse" : "ft-mini-card--blood"
  } ${tile.isSelected ? "ft-mini-card--selected" : ""} ${
    tile.isHighlighted ? "ft-mini-card--highlighted" : ""
  } ${tile.isDimmed ? "ft-mini-card--dimmed" : ""} ${
    interactive ? "ft-mini-card--interactive" : ""
  }`;

  const inner = (
    <>
      <span className="ft-mini-card__name">{person.fullName}</span>
      {person.relationshipLabel && (
        <span className="ft-mini-card__rel">{person.relationshipLabel}</span>
      )}
    </>
  );

  if (interactive && onTileClick) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onTileClick(person.id);
        }}
        className={baseClass}
        title={`${tile.hint}: ${person.fullName}`}
      >
        {inner}
      </button>
    );
  }

  if (!person.isLiving && person.linkedMemorialSlug) {
    return (
      <Link
        href={`/memorial/${person.linkedMemorialSlug}`}
        className={baseClass}
        title={`Open ${person.fullName}'s memorial`}
      >
        {inner}
      </Link>
    );
  }

  return <div className={baseClass}>{inner}</div>;
}

function SiblingMiniTreeBranch({
  node,
  interactive,
  selectedId,
  onTileClick,
}: {
  node: SubtreeNode;
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
}) {
  const hasKids = node.children.length > 0;

  return (
    <li className="ft-mini-tree__item">
      <div className="ft-mini-tree__node-wrap">
        <div className="ft-mini-tree__couple">
          <SiblingMiniNode
            person={node.person}
            interactive={interactive}
            selected={selectedId === node.person.id}
            onTileClick={onTileClick}
          />
          {node.spouse && (
            <>
              <span className="ft-mini-tree__couple-link" aria-hidden />
              <SiblingMiniNode
                person={node.spouse}
                isSpouse
                interactive={interactive}
                selected={selectedId === node.spouse.id}
                onTileClick={onTileClick}
              />
            </>
          )}
        </div>
        {hasKids && (
          <>
            <span className="ft-mini-tree__stem-down" aria-hidden />
            <ul
              className={`ft-mini-tree__children ${
                node.children.length === 1 ? "ft-mini-tree__children--single" : ""
              }`}
            >
              {node.children.map((child) => (
                <SiblingMiniTreeBranch
                  key={child.person.id}
                  node={child}
                  interactive={interactive}
                  selectedId={selectedId}
                  onTileClick={onTileClick}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </li>
  );
}

function SiblingHoverCard({
  node,
  interactive,
  selectedId,
  onTileClick,
  expandSiblingTrees,
}: {
  node: SubtreeNode;
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
  expandSiblingTrees?: boolean;
}) {
  const hasDescendants = node.children.length > 0;
  const hasPartner = Boolean(node.spouse);
  const [popoverZoom, setPopoverZoom] = useState(1);
  const treeInnerRef = useRef<HTMLDivElement>(null);
  const [treeSize, setTreeSize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });

  useLayoutEffect(() => {
    const el = treeInnerRef.current;
    if (!el || !hasDescendants) return;
    const measure = () => {
      const w = el.scrollWidth || el.offsetWidth;
      const h = el.scrollHeight || el.offsetHeight;
      if (w > 0 && h > 0) setTreeSize({ w, h });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasDescendants, node]);

  const coupleTitle = node.spouse
    ? `${node.person.fullName} & ${node.spouse.fullName}`
    : node.person.fullName;

  const zoomPct = Math.round(popoverZoom * 100);

  return (
    <div
      className={`family-tree-branch-column family-tree-branch-column--sibling ${
        expandSiblingTrees ? "family-tree-sibling-expanded" : "family-tree-sibling-hover"
      } ${
        hasDescendants ? "family-tree-sibling-hover--has-kids" : ""
      }`}
    >
      {/* Sibling with partner stacked vertically; kids/descendants tree on hover */}
      <div className="family-tree-sibling-stack flex flex-col items-center">
        <PersonNode
          person={node.person}
          variant="sibling"
          interactive={interactive}
          selected={selectedId === node.person.id}
          onClick={onTileClick}
        />
        {hasPartner && node.spouse && (
          <>
            <VerticalStem short />
            <PersonNode
              person={node.spouse}
              variant="sibling-partner"
              interactive={interactive}
              selected={selectedId === node.spouse.id}
              onClick={onTileClick}
            />
          </>
        )}
      </div>
      {hasDescendants && (
        <div
          className={`family-tree-sibling-popover ${
            expandSiblingTrees ? "family-tree-sibling-popover--expanded" : ""
          }`}
          role="dialog"
          aria-label={`Family tree of ${coupleTitle}`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Vertical connector rising from the popover card to meet the sibling/partner box */}
          <span className="family-tree-sibling-popover__origin-stem" aria-hidden />

          <div className="family-tree-sibling-popover__card">
            <div className="family-tree-sibling-popover__header">
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-gold-700">
                Family of {coupleTitle}
              </p>
              <div
                className="flex shrink-0 items-center gap-1"
                aria-label="Zoom sibling family tree"
              >
                <button
                  type="button"
                  onClick={() =>
                    setPopoverZoom((z) =>
                      Math.max(0.5, Math.round((z - 0.15) * 100) / 100)
                    )
                  }
                  disabled={popoverZoom <= 0.5}
                  className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-[11px] font-medium leading-none text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                  title="Zoom out"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => setPopoverZoom(1)}
                  className="min-w-[2.6rem] rounded border border-stone-200 bg-stone-50 px-1 py-0.5 text-center text-[10px] tabular-nums text-stone-600 hover:bg-stone-100"
                  title="Reset zoom to 100%"
                >
                  {zoomPct}%
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPopoverZoom((z) =>
                      Math.min(1.6, Math.round((z + 0.15) * 100) / 100)
                    )
                  }
                  disabled={popoverZoom >= 1.6}
                  className="rounded border border-stone-300 bg-white px-1.5 py-0.5 text-[11px] font-medium leading-none text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                  title="Zoom in"
                >
                  +
                </button>
              </div>
            </div>

            {/* Scalable pedigree tree viewport */}
            <div className="family-tree-sibling-popover__viewport">
              <div
                className="mx-auto"
                style={
                  treeSize.w > 0
                    ? {
                        width: Math.ceil(treeSize.w * popoverZoom),
                        height: Math.ceil(treeSize.h * popoverZoom),
                      }
                    : undefined
                }
              >
                <div
                  ref={treeInnerRef}
                  className="ft-mini-tree"
                  style={{
                    transform: `scale(${popoverZoom})`,
                    transformOrigin: "top left",
                  }}
                >
                  {/* Vertical line descending from origin into the children horizontal rail */}
                  <div className="ft-mini-tree__root-stem" aria-hidden />
                  <ul
                    className={`ft-mini-tree__children ${
                      node.children.length === 1
                        ? "ft-mini-tree__children--single"
                        : ""
                    }`}
                  >
                    {node.children.map((child) => (
                      <SiblingMiniTreeBranch
                        key={child.person.id}
                        node={child}
                        interactive={interactive}
                        selectedId={selectedId}
                        onTileClick={onTileClick}
                      />
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <p className="mt-2 text-center text-[10px] text-stone-400">
              {interactive
                ? "Click any person to edit or add partner / children"
                : "Hover to view · use − / + to zoom"}
            </p>
          </div>
        </div>
      )}
      {hasDescendants && !expandSiblingTrees && (
        <p className="mt-1 text-center text-[10px] text-stone-400">
          {interactive ? "Hover to view / edit family" : "Hover for family"}
        </p>
      )}
    </div>
  );
}

/**
 * One side of the couple: parents → connector lines → person + their siblings.
 * Memorial and partner lineages are drawn separately.
 */
function LineageBranch({
  label,
  parents,
  showParents,
  childCount,
  side,
  interactive,
  selectedId,
  onTileClick,
  children,
}: {
  label: string;
  parents: ParentPair;
  showParents: boolean;
  childCount: number;
  side: "memorial" | "partner";
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
  children: ReactNode;
}) {
  return (
    <div className={`family-tree-lineage family-tree-lineage--${side}`}>
      {showParents && (
        <ParentPairRow
          label={label}
          pair={parents}
          interactive={interactive}
          selectedId={selectedId}
          onTileClick={onTileClick}
        />
      )}
      {showParents && <PedigreeConnector childCount={childCount} />}
      <PedigreeKidsRow
        childCount={childCount}
        showRail={showParents}
        className={`family-tree-pedigree__kids ${
          childCount === 1 ? "family-tree-pedigree__kids--single" : ""
        }`}
      >
        {children}
      </PedigreeKidsRow>
    </div>
  );
}

/**
 * Memorial lineage and partner lineage side by side (same visual row for the couple),
 * each with its own parent→children lines.
 */
function CoupleLineages({
  deceased,
  memorialOrder,
  memorialSiblings,
  memorialParents,
  spouse,
  partnerOrder,
  partnerSiblings,
  partnerParents,
  interactive,
  selectedId,
  onTileClick,
  expandSiblingTrees,
}: {
  deceased: TreePerson;
  memorialOrder: number;
  memorialSiblings: SiblingSlot[];
  memorialParents: ParentPair;
  spouse: TreePerson | null;
  partnerOrder: number;
  partnerSiblings: SiblingSlot[];
  partnerParents: ParentPair;
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
  expandSiblingTrees?: boolean;
}) {
  const byOrderThenName = (a: SiblingSlot, b: SiblingSlot) =>
    a.order - b.order ||
    a.node.person.fullName.localeCompare(b.node.person.fullName);

  const memorialLeft = memorialSiblings
    .filter((slot) => slot.order < memorialOrder)
    .sort(byOrderThenName);
  const memorialRight = memorialSiblings
    .filter((slot) => slot.order >= memorialOrder)
    .sort(byOrderThenName);

  // Same as memorial: siblings with lower birth order sit left of the partner.
  const partnerLeft = partnerSiblings
    .filter((slot) => slot.order < partnerOrder)
    .sort(byOrderThenName);
  const partnerRight = partnerSiblings
    .filter((slot) => slot.order >= partnerOrder)
    .sort(byOrderThenName);

  const memorialChildCount = memorialSiblings.length + 1;
  const partnerChildCount = spouse ? partnerSiblings.length + 1 : 0;
  const showMemorialParents = pairHasParents(memorialParents);
  const showPartnerParents = Boolean(spouse) && pairHasParents(partnerParents);

  const siblingFrameKey = [...memorialSiblings, ...partnerSiblings]
    .map((slot) => {
      const p = slot.node.person;
      const s = slot.node.spouse;
      return [
        p.id,
        p.fullName,
        p.isLiving ? "1" : "0",
        p.relationshipLabel ?? "",
        s?.id ?? "",
        s?.fullName ?? "",
        s?.isLiving ? "1" : "0",
        s?.relationshipLabel ?? "",
      ].join(":");
    })
    .join("|");
  const lineagesRef = useEqualSiblingFrames(siblingFrameKey);

  return (
    <div className="family-tree-tier">
      <p className="mb-3 text-center text-xs font-medium uppercase tracking-wider text-stone-400">
        {spouse
          ? "Memorial person, partner & siblings"
          : memorialSiblings.length > 0
            ? "Memorial person & siblings"
            : "Memorial person"}
      </p>
      <div ref={lineagesRef} className="family-tree-lineages">
        <LineageBranch
          label="Memorial person's parents"
          parents={memorialParents}
          showParents={showMemorialParents}
          childCount={memorialChildCount}
          side="memorial"
          interactive={interactive}
          selectedId={selectedId}
          onTileClick={onTileClick}
        >
          {memorialLeft.map((slot) => (
            <PedigreeChild key={slot.node.person.id}>
              <SiblingHoverCard
                node={slot.node}
                interactive={interactive}
                selectedId={selectedId}
                onTileClick={onTileClick}
                expandSiblingTrees={expandSiblingTrees}
              />
            </PedigreeChild>
          ))}
          <PedigreeChild>
            <div className="family-tree-branch-column family-tree-branch-column--memorial">
              <PersonNode
                person={deceased}
                variant="memorial"
                size="lg"
                interactive={interactive}
                selected={selectedId === deceased.id}
                onClick={onTileClick}
              />
            </div>
          </PedigreeChild>
          {memorialRight.map((slot) => (
            <PedigreeChild key={slot.node.person.id}>
              <SiblingHoverCard
                node={slot.node}
                interactive={interactive}
                selectedId={selectedId}
                onTileClick={onTileClick}
                expandSiblingTrees={expandSiblingTrees}
              />
            </PedigreeChild>
          ))}
        </LineageBranch>

        {spouse && (
          <LineageBranch
            label="Partner's parents"
            parents={partnerParents}
            showParents={showPartnerParents}
            childCount={partnerChildCount}
            side="partner"
            interactive={interactive}
            selectedId={selectedId}
            onTileClick={onTileClick}
          >
            {partnerLeft.map((slot) => (
              <PedigreeChild key={slot.node.person.id}>
                <SiblingHoverCard
                  node={slot.node}
                  interactive={interactive}
                  selectedId={selectedId}
                  onTileClick={onTileClick}
                  expandSiblingTrees={expandSiblingTrees}
                />
              </PedigreeChild>
            ))}
            <PedigreeChild>
              <div className="family-tree-branch-column family-tree-branch-column--partner">
                <PersonNode
                  person={spouse}
                  variant="memorial-partner"
                  size="lg"
                  interactive={interactive}
                  selected={selectedId === spouse.id}
                  onClick={onTileClick}
                />
              </div>
            </PedigreeChild>
            {partnerRight.map((slot) => (
              <PedigreeChild key={slot.node.person.id}>
                <SiblingHoverCard
                  node={slot.node}
                  interactive={interactive}
                  selectedId={selectedId}
                  onTileClick={onTileClick}
                  expandSiblingTrees={expandSiblingTrees}
                />
              </PedigreeChild>
            ))}
          </LineageBranch>
        )}
      </div>
    </div>
  );
}

type DescentAnchorMode = "previous-couple" | "memorial-couple";

type DescentJoinGeom = {
  left: number;
  right: number;
  mid: number;
  /** Leg top offsets relative to the join box (often negative to reach parents). */
  leftTop: number;
  rightTop: number;
  leftHeight: number;
  rightHeight: number;
};

function resolveDescentAnchors(
  descentRoot: HTMLElement,
  mode: DescentAnchorMode
): { left: HTMLElement; right: HTMLElement | null } | null {
  if (mode === "memorial-couple") {
    const tree = descentRoot.closest(".family-tree-inner");
    if (!tree) return null;
    const memorial = tree.querySelector<HTMLElement>(
      ".family-tree-node--memorial"
    );
    if (!memorial) return null;
    const partner = tree.querySelector<HTMLElement>(
      ".family-tree-node--memorial-partner"
    );
    return { left: memorial, right: partner };
  }

  const prev = descentRoot.previousElementSibling;
  if (!(prev instanceof HTMLElement)) return null;
  const nodes = prev.querySelectorAll<HTMLElement>(".family-tree-node");
  if (nodes.length === 0) return null;
  return {
    left: nodes[0],
    right: nodes.length > 1 ? nodes[nodes.length - 1] : null,
  };
}

/**
 * Pedigree join under a couple (or single parent):
 * verticals from parents → horizontal bar → centre stem →
 * horizontal bar across children → vertical to each child.
 *
 * Legs are measured to the parent person centres (memorial + partner,
 * or the couple row directly above) instead of a fixed middle width.
 */
function DescentPedigree({
  hasCouple,
  childCount,
  anchorMode = "previous-couple",
  label,
  children,
}: {
  hasCouple: boolean;
  childCount: number;
  anchorMode?: DescentAnchorMode;
  label?: string;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [geom, setGeom] = useState<DescentJoinGeom | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || childCount <= 0) {
      setGeom(null);
      return;
    }

    const measure = () => {
      const anchors = resolveDescentAnchors(root, anchorMode);
      const join = root.querySelector<HTMLElement>(
        ".family-tree-descent__join"
      );
      if (!anchors || !join) {
        setGeom(null);
        return;
      }

      const rootRect = root.getBoundingClientRect();
      // Keep last geometry when print DOM is temporarily display:none.
      if (rootRect.width < 8) return;
      const scale = getInnerScale(root);

      const joinRect = join.getBoundingClientRect();
      const leftRect = anchors.left.getBoundingClientRect();
      const rightRect = anchors.right
        ? anchors.right.getBoundingClientRect()
        : leftRect;

      const left = (leftRect.left + leftRect.width / 2 - joinRect.left) / scale;
      const right =
        (rightRect.left + rightRect.width / 2 - joinRect.left) / scale;

      // Reach from each person's bottom up/down to the crossbar (0.85rem).
      const rem = parseFloat(
        getComputedStyle(document.documentElement).fontSize || "16"
      );
      const crossbarY = 0.85 * rem;
      const leftTop = (leftRect.bottom - joinRect.top) / scale;
      const rightTop = (rightRect.bottom - joinRect.top) / scale;

      setGeom({
        left,
        right,
        mid: (left + right) / 2,
        leftTop,
        rightTop,
        leftHeight: Math.max(crossbarY - leftTop, 0),
        rightHeight: Math.max(crossbarY - rightTop, 0),
      });
    };

    const observeAll = (ro: ResizeObserver) => {
      ro.observe(root);
      const anchors = resolveDescentAnchors(root, anchorMode);
      if (anchors) {
        ro.observe(anchors.left);
        if (anchors.right) ro.observe(anchors.right);
      }
      const tree = root.closest(".family-tree-inner");
      if (tree instanceof HTMLElement) {
        ro.observe(tree);
        const lineages = tree.querySelector<HTMLElement>(".family-tree-lineages");
        if (lineages) ro.observe(lineages);
      }
    };

    const ro = new ResizeObserver(() => {
      ro.disconnect();
      measure();
      observeAll(ro);
    });

    measure();
    observeAll(ro);
    window.addEventListener("resize", measure);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [hasCouple, childCount, anchorMode, children]);

  if (childCount <= 0) return null;

  const coupleSpread =
    hasCouple && geom ? Math.max(0, geom.right - geom.left) : 0;

  return (
    <div
      ref={rootRef}
      className={`family-tree-descent ${
        hasCouple
          ? "family-tree-descent--couple"
          : "family-tree-descent--single"
      }${anchorMode === "memorial-couple" ? " family-tree-descent--memorial" : ""}`}
      style={
        geom
          ? ({ ["--ft-descent-mid"]: `${geom.mid}px` } as CSSProperties)
          : undefined
      }
    >
      <div className="family-tree-descent__join" aria-hidden>
        {hasCouple && geom && coupleSpread > 0 ? (
          <>
            <span
              className="family-tree-descent__leg"
              style={{
                left: geom.left,
                top: geom.leftTop,
                height: geom.leftHeight,
              }}
            />
            <span
              className="family-tree-descent__leg"
              style={{
                left: geom.right,
                top: geom.rightTop,
                height: geom.rightHeight,
              }}
            />
            <span
              className="family-tree-descent__crossbar"
              style={{ left: geom.left, width: coupleSpread }}
            />
          </>
        ) : null}
        <span className="family-tree-descent__stem" />
      </div>
      {label ? (
        <p className="family-tree-descent__label">
          <span>{label}</span>
        </p>
      ) : null}
      <PedigreeKidsRow
        childCount={childCount}
        className={`family-tree-descent__kids ${
          childCount === 1 ? "family-tree-descent__kids--single" : ""
        }`}
      >
        {children}
      </PedigreeKidsRow>
    </div>
  );
}

function DescendantsTier({
  childNodes,
  hasCouple,
  interactive,
  selectedId,
  onTileClick,
}: {
  childNodes: SubtreeNode[];
  hasCouple: boolean;
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
}) {
  if (childNodes.length === 0) return null;
  return (
    <div className="family-tree-tier family-tree-tier--descendants">
      <DescentPedigree
        hasCouple={hasCouple}
        childCount={childNodes.length}
        anchorMode="memorial-couple"
        label="Children & descendants"
      >
        {childNodes.map((node) => (
          <div key={node.person.id} className="family-tree-descent__child">
            <SubtreeBranch
              node={node}
              depth={1}
              interactive={interactive}
              selectedId={selectedId}
              onTileClick={onTileClick}
            />
          </div>
        ))}
      </DescentPedigree>
    </div>
  );
}

function SubtreeBranch({
  node,
  depth = 0,
  interactive,
  selectedId,
  onTileClick,
}: {
  node: SubtreeNode;
  depth?: number;
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const hasCouple = Boolean(node.spouse);
  const descendantSize: NodeSize | undefined =
    depth === 1
      ? "child"
      : depth === 2
        ? "grandchild"
        : depth >= 3
          ? "great-grandchild"
          : undefined;

  return (
    <div className="family-tree-branch-column flex shrink-0 flex-col items-center">
      <CoupleRow
        left={node.person}
        right={node.spouse}
        leftVariant="default"
        size={descendantSize}
        interactive={interactive}
        selectedId={selectedId}
        onTileClick={onTileClick}
      />
      {hasChildren && (
        <DescentPedigree hasCouple={hasCouple} childCount={node.children.length}>
          {node.children.map((child) => (
            <div key={child.person.id} className="family-tree-descent__child">
              <SubtreeBranch
                node={child}
                depth={depth + 1}
                interactive={interactive}
                selectedId={selectedId}
                onTileClick={onTileClick}
              />
            </div>
          ))}
        </DescentPedigree>
      )}
    </div>
  );
}

function TreeRow({
  people,
  linked,
  interactive,
  selectedId,
  onTileClick,
}: {
  people: TreePerson[];
  linked?: boolean;
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
}) {
  if (people.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-0">
      {people.map((person, index) => (
        <div key={person.id} className="flex items-center">
          {linked && index > 0 && <HorizontalLink />}
          <PersonNode
            person={person}
            size="sm"
            interactive={interactive}
            selected={selectedId === person.id}
            onClick={onTileClick}
          />
        </div>
      ))}
    </div>
  );
}

export function FamilyTreeView({
  memorial,
  members,
  interactive,
  selectedId,
  selectedIds,
  highlightedIds,
  onTileClick,
  interactiveHint = "Click to edit",
  interactiveHelp,
  expandSiblingTrees = false,
  dimUnselected = false,
  showPrintControls = true,
}: {
  memorial: Memorial;
  members: FamilyMember[];
  interactive?: boolean;
  selectedId?: string | null;
  selectedIds?: string[];
  highlightedIds?: string[];
  onTileClick?: (personId: string) => void;
  interactiveHint?: string;
  interactiveHelp?: string;
  expandSiblingTrees?: boolean;
  dimUnselected?: boolean;
  /** Show zoom-out + Print / Save as PDF for the whole tree (default on). */
  showPrintControls?: boolean;
}) {
  const treeUi = useMemo<FamilyTreeUi>(
    () => ({
      selectedId,
      selectedIds: selectedIds ?? [],
      highlightedIds: highlightedIds ?? [],
      interactiveHint,
      dimUnselected,
    }),
    [dimUnselected, highlightedIds, interactiveHint, selectedId, selectedIds]
  );
  const layout = buildFamilyTreeLayout(memorial, members);
  const hasContent = treeHasContent(layout);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [naturalSize, setNaturalSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [paper, setPaper] = useState<FamilyTreePaper>("A4");
  const [orientation, setOrientation] =
    useState<FamilyTreeOrientation>("landscape");
  const [printOpen, setPrintOpen] = useState(false);
  const [printing, setPrinting] = useState(false);

  // Track unscaled tree dimensions so transform:scale() wraps tightly.
  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const sync = () => {
      const width = Math.max(inner.scrollWidth, inner.offsetWidth);
      const height = Math.max(inner.scrollHeight, inner.offsetHeight);
      if (width > 0 && height > 0) {
        setNaturalSize((prev) =>
          prev && prev.width === width && prev.height === height
            ? prev
            : { width, height }
        );
      }
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [memorial, members]);

  const didAutoInitRef = useRef(false);

  // On first render (page load or when Family Tree section is expanded):
  // 1. Scale down automatically if needed so at least ~55% of the tree is visible.
  // 2. Center the horizontal scroll directly on the memorial person.
  useEffect(() => {
    if (didAutoInitRef.current || !naturalSize) return;
    const scroller = scrollerRef.current;
    if (!scroller || scroller.clientWidth <= 0) return;

    didAutoInitRef.current = true;
    const availW = Math.max(scroller.clientWidth - 24, 160);
    // Ensure at least ~55% of the tree width fits in view (clamped to 45%–100%).
    const targetScale =
      naturalSize.width > availW
        ? Math.max(0.45, Math.min(1, Number((availW / (naturalSize.width * 0.55)).toFixed(2))))
        : 1;

    if (targetScale < 1) {
      setPreviewZoom(targetScale);
    }

    const centerMemorial = () => {
      const node = scroller.querySelector<HTMLElement>(".family-tree-node--memorial");
      if (!node) return;
      const scrollerRect = scroller.getBoundingClientRect();
      const nodeRect = node.getBoundingClientRect();
      const nodeCenterInScroller =
        nodeRect.left - scrollerRect.left + scroller.scrollLeft + nodeRect.width / 2;
      const targetLeft = Math.max(0, nodeCenterInScroller - scroller.clientWidth / 2);
      scroller.scrollLeft = targetLeft;
    };

    // Wait two frames so the updated scale & stage dimensions are applied first.
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(centerMemorial);
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [naturalSize]);

  const clearInnerScale = useCallback(
    (inner: HTMLElement, stage: HTMLElement | null) => {
      inner.style.zoom = "";
      inner.style.transform = "";
      inner.style.transformOrigin = "";
      inner.style.width = "";
      delete inner.dataset.treeScale;
      if (stage) {
        stage.style.width = "";
        stage.style.height = "";
      }
    },
    []
  );

  const fitPreviewToScroller = useCallback(() => {
    const scroller = scrollerRef.current;
    const inner = innerRef.current;
    if (!scroller || !inner) return;
    const naturalW = Math.max(inner.scrollWidth, inner.offsetWidth, 1);
    const naturalH = Math.max(inner.scrollHeight, inner.offsetHeight, 1);
    const pad = 24;
    const maxW = Math.max(scroller.clientWidth - pad, 120);
    const maxH = Math.max(
      Math.min(window.innerHeight * 0.7, 640) - pad,
      160
    );
    const next = fitScale(naturalW, naturalH, maxW, maxH);
    setPreviewZoom(Math.max(0.1, Math.min(1, Number(next.toFixed(3)))));
  }, []);

  const runPrint = useCallback(() => {
    const inner = innerRef.current;
    const stage = stageRef.current;
    const scroller = scrollerRef.current;
    if (!inner || !scroller) return;

    setPrinting(true);
    const prevZoom = previewZoom;
    setPreviewZoom(1);
    clearInnerScale(inner, stage);
    scroller.classList.add("family-tree--print-measure");

    const pageStyleId = "kalvettu-family-tree-page";
    document.getElementById(pageStyleId)?.remove();
    const style = document.createElement("style");
    style.id = pageStyleId;
    style.textContent = familyTreePageCss(paper, orientation);
    document.head.appendChild(style);
    document.body.classList.add("print-family-standalone");
    document.body.classList.toggle(
      "print-family-landscape",
      orientation === "landscape"
    );
    document.body.dataset.familyPrintPaper = paper;

    const box = FAMILY_TREE_PAGE_CONTENT_PX[paper][orientation];

    const cleanup = () => {
      clearInnerScale(inner, stage);
      scroller.classList.remove("family-tree--print-measure");
      document.body.classList.remove(
        "print-family-standalone",
        "print-family-landscape"
      );
      delete document.body.dataset.familyPrintPaper;
      document.getElementById(pageStyleId)?.remove();
      setPreviewZoom(prevZoom);
      setPrinting(false);
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);

    // Wait a tick so React drops preview scale before measuring.
    window.setTimeout(() => {
      clearInnerScale(inner, stage);
      void inner.offsetWidth;
      // Sync all connector lines (memorial-partner crossbar + rails) to the
      // unscaled print-measure layout before applying transform:scale().
      window.dispatchEvent(new Event("resize"));
      window.requestAnimationFrame(() => {
        const naturalW = Math.max(inner.scrollWidth, inner.offsetWidth, 1);
        const naturalH = Math.max(inner.scrollHeight, inner.offsetHeight, 1);
        const scale = fitScale(naturalW, naturalH, box.width, box.height);
        inner.dataset.treeScale = String(scale);
        inner.style.transformOrigin = "top left";
        inner.style.transform = `scale(${scale})`;
        if (stage) {
          stage.style.width = `${Math.ceil(naturalW * scale)}px`;
          stage.style.height = `${Math.ceil(naturalH * scale)}px`;
        }
        window.setTimeout(() => window.print(), 60);
      });
    }, 50);
  }, [clearInnerScale, orientation, paper, previewZoom]);

  if (!hasContent && !interactive) {
    return (
      <p className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-stone-500">
        No family members added yet.
      </p>
    );
  }

  const zoomPercent = Math.round(previewZoom * 100);

  return (
    <FamilyTreeUiContext.Provider value={treeUi}>
    <div className="family-tree-print-host">
      {showPrintControls && hasContent && (
        <div className="no-print mb-3 flex flex-col gap-2 rounded-xl border border-stone-200 bg-white p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wide text-stone-500">
              Whole tree
            </span>
            <button
              type="button"
              onClick={fitPreviewToScroller}
              className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
            >
              Zoom to fit
            </button>
            <label className="flex items-center gap-2 text-sm text-stone-600">
              <span className="tabular-nums text-xs text-stone-500">
                {zoomPercent}%
              </span>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={zoomPercent}
                onChange={(e) =>
                  setPreviewZoom(Number(e.target.value) / 100)
                }
                className="w-28 accent-maroon-700"
                aria-label="Zoom family tree"
              />
            </label>
            <button
              type="button"
              onClick={() => setPreviewZoom(1)}
              disabled={previewZoom === 1}
              className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50 disabled:opacity-40"
            >
              100%
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPrintOpen((o) => !o)}
            className="rounded-lg border border-maroon-300 bg-maroon-50 px-3 py-1.5 text-sm text-maroon-800 hover:bg-maroon-100"
          >
            {printOpen ? "Hide print options" : "Print / Save as PDF"}
          </button>
        </div>
      )}

      {showPrintControls && printOpen && hasContent && (
        <div className="no-print mb-3 rounded-xl border border-maroon-200 bg-maroon-50/40 p-3 sm:p-4">
          <p className="text-sm font-medium text-maroon-800">
            Print the whole family tree
          </p>
          <p className="mt-1 text-xs text-stone-500">
            The tree is scaled to fit one page. Choose paper size, then Print —
            pick “Save as PDF” in the browser dialog if you want a file.
          </p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <label className="block text-sm text-stone-700">
              <span className="mb-1 block text-xs font-medium text-stone-500">
                Paper
              </span>
              <select
                value={paper}
                onChange={(e) => setPaper(e.target.value as FamilyTreePaper)}
                className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                {FAMILY_TREE_PAPER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm text-stone-700">
              <span className="mb-1 block text-xs font-medium text-stone-500">
                Orientation
              </span>
              <select
                value={orientation}
                onChange={(e) =>
                  setOrientation(e.target.value as FamilyTreeOrientation)
                }
                className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="landscape">Landscape (recommended)</option>
                <option value="portrait">Portrait</option>
              </select>
            </label>
            <button
              type="button"
              disabled={printing}
              onClick={runPrint}
              className="rounded-lg bg-maroon-700 px-4 py-2 text-sm text-white hover:bg-maroon-800 disabled:opacity-50"
            >
              {printing ? "Preparing…" : `Print ${paper} ${orientation}`}
            </button>
          </div>
        </div>
      )}

      <div
        ref={scrollerRef}
        className="family-tree max-w-full overflow-x-auto overscroll-x-contain rounded-none border-y border-stone-200 bg-cream-50/50 px-3 py-6 sm:rounded-xl sm:border sm:px-4 sm:py-8"
      >
        <p className="mb-3 text-center text-xs text-stone-400 sm:hidden no-print">
          Swipe sideways to see more of the tree
        </p>
        {interactive && (
          <p className="mb-4 text-center text-sm text-stone-600 no-print">
            {interactiveHelp ?? (
              <>
                Click a person to <strong>edit birth order</strong> or add their{" "}
                <strong>partner</strong>, <strong>child</strong>, or{" "}
                <strong>sibling</strong>. Sibling children appear on hover.
              </>
            )}
          </p>
        )}

        <div className="family-tree-print-header mb-4 text-center">
          <p className="text-xs uppercase tracking-widest text-stone-500">
            Family tree
          </p>
          <p className="font-serif text-lg text-maroon-800 sm:text-xl">
            {memorial.fullName}
          </p>
          {memorial.dateOfBirth && (
            <p className="mt-1 text-sm text-stone-500">
              {formatLifeDates(memorial.dateOfBirth, memorial.dateOfPassing)}
            </p>
          )}
        </div>

        <div
          ref={stageRef}
          className="family-tree-zoom-stage mx-auto"
          style={
            previewZoom < 1 && naturalSize
              ? {
                  width: Math.ceil(naturalSize.width * previewZoom),
                  height: Math.ceil(naturalSize.height * previewZoom),
                }
              : undefined
          }
        >
          <div
            ref={innerRef}
            className="family-tree-inner"
            data-tree-scale={previewZoom < 1 ? String(previewZoom) : undefined}
            style={
              previewZoom < 1
                ? ({
                    transform: `scale(${previewZoom})`,
                    transformOrigin: "top left",
                  } as CSSProperties)
                : undefined
            }
          >
            <CoupleLineages
              deceased={layout.deceased}
              memorialOrder={layout.memorialSiblingOrder}
              memorialSiblings={layout.memorialSiblings}
              memorialParents={layout.deceasedParents}
              spouse={layout.spouse}
              partnerOrder={layout.partnerSiblingOrder}
              partnerSiblings={layout.partnerSiblings}
              partnerParents={layout.partnerParents}
              interactive={interactive}
              selectedId={selectedId}
              onTileClick={onTileClick}
              expandSiblingTrees={expandSiblingTrees}
            />

            {/* Children hang under the memorial couple with pedigree connectors */}
            <DescendantsTier
              childNodes={layout.children}
              hasCouple={Boolean(layout.spouse)}
              interactive={interactive}
              selectedId={selectedId}
              onTileClick={onTileClick}
            />

            {layout.others.length > 0 && (
              <div className="family-tree-tier mt-6 border-t border-stone-200 pt-6">
                <p className="mb-3 text-center text-xs font-medium uppercase tracking-wider text-stone-400">
                  Other relatives
                </p>
                <TreeRow
                  people={layout.others}
                  linked
                  interactive={interactive}
                  selectedId={selectedId}
                  onTileClick={onTileClick}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
    </FamilyTreeUiContext.Provider>
  );
}
