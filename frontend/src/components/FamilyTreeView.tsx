"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Image from "next/image";
import type { FamilyMember, Memorial } from "@/lib/types";
import {
  buildFamilyTreeLayout,
  treeHasContent,
  type SiblingSlot,
  type SubtreeNode,
  type TreePerson,
  type ParentPair,
} from "@/lib/family-tree-builder";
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
  if (!person) return null;

  const name = person.fullName?.trim() || "Unknown";

  const baseClass = [
    "family-tree-node",
    `family-tree-node--${variant}`,
    `family-tree-node--${size}`,
    interactive ? "family-tree-node--interactive" : "",
    selected ? "family-tree-node--selected" : "",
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
        <span className="family-tree-node__hint">Click to edit</span>
      )}
    </>
  );

  if (interactive && onClick) {
    return (
      <button
        type="button"
        className={baseClass}
        onClick={() => onClick(person.id)}
        aria-label={`${name} — click to edit family`}
      >
        {inner}
      </button>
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

    const anchorCenter = (kid: HTMLElement, rootRect: DOMRect) => {
      const rect = bloodChild(kid).getBoundingClientRect();
      return rect.left + rect.width / 2 - rootRect.left;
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
      // After print zoom, getBoundingClientRect is scaled but CSS left is not —
      // refuse to overwrite a good unzoomed rail.
      const zoomedInner = root.closest(
        ".family-tree-inner"
      ) as HTMLElement | null;
      const zoomVal = zoomedInner?.style.zoom;
      if (zoomVal && zoomVal !== "" && Number(zoomVal) > 0 && Number(zoomVal) < 1) {
        return;
      }

      // Drop stems sit over each blood child (spouse sits beside, no drop).
      kids.forEach((kid) => {
        const blood = bloodChild(kid);
        const kidRect = kid.getBoundingClientRect();
        const bloodRect = blood.getBoundingClientRect();
        const dropX =
          bloodRect.left + bloodRect.width / 2 - kidRect.left;
        kid.style.setProperty("--ft-drop-x", `${dropX}px`);
      });

      const left = anchorCenter(kids[0], rootRect);
      const right = anchorCenter(kids[kids.length - 1], rootRect);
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

function SiblingHoverCard({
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
  const hasDescendants = node.children.length > 0;
  const hasPartner = Boolean(node.spouse);

  return (
    <div
      className={`family-tree-branch-column family-tree-branch-column--sibling family-tree-sibling-hover ${
        hasDescendants ? "family-tree-sibling-hover--has-kids" : ""
      }`}
    >
      {/* Sibling with partner stacked vertically; kids/descendants only on hover */}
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
        <div className="family-tree-sibling-popover" role="tooltip">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-gold-700">
            Family of {node.person.fullName}
          </p>
          <div className="family-tree-sibling-popover__kids">
            {node.children.map((child) => (
              <div
                key={child.person.id}
                className="family-tree-sibling-popover__kid"
              >
                <span className="font-medium text-maroon-800">
                  {child.person.fullName}
                </span>
                <span className="block text-stone-500">
                  {child.person.relationshipLabel}
                </span>
                {child.spouse && (
                  <span className="block text-stone-500">
                    & {child.spouse.fullName}
                  </span>
                )}
                {child.children.length > 0 && (
                  <div className="family-tree-sibling-popover__grandkids">
                    {child.children.map((gc) => (
                      <span key={gc.person.id} className="text-stone-500">
                        {gc.person.fullName}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-stone-400">
            Hover to view · not shown in main tree
          </p>
        </div>
      )}
      {hasDescendants && (
        <p className="mt-1 text-center text-[10px] text-stone-400">
          Hover for children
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

      const joinRect = join.getBoundingClientRect();
      const leftRect = anchors.left.getBoundingClientRect();
      const rightRect = anchors.right
        ? anchors.right.getBoundingClientRect()
        : leftRect;

      const left = leftRect.left + leftRect.width / 2 - rootRect.left;
      const right = rightRect.left + rightRect.width / 2 - rootRect.left;

      // Reach from each person's bottom up/down to the crossbar (0.85rem).
      const rem = parseFloat(
        getComputedStyle(document.documentElement).fontSize || "16"
      );
      const crossbarY = 0.85 * rem;
      const leftTop = leftRect.bottom - joinRect.top;
      const rightTop = rightRect.bottom - joinRect.top;

      setGeom({
        left,
        right,
        mid: (left + right) / 2,
        leftTop,
        rightTop,
        leftHeight: Math.max(crossbarY - leftTop, crossbarY),
        rightHeight: Math.max(crossbarY - rightTop, crossbarY),
      });
    };

    const ro = new ResizeObserver(() => {
      ro.disconnect();
      measure();
      ro.observe(root);
      const anchors = resolveDescentAnchors(root, anchorMode);
      if (anchors) {
        ro.observe(anchors.left);
        if (anchors.right) ro.observe(anchors.right);
      }
      const tree = root.closest(".family-tree-inner");
      if (tree instanceof HTMLElement) ro.observe(tree);
    });

    measure();
    ro.observe(root);
    const anchors = resolveDescentAnchors(root, anchorMode);
    if (anchors) {
      ro.observe(anchors.left);
      if (anchors.right) ro.observe(anchors.right);
    }
    const tree = root.closest(".family-tree-inner");
    if (tree instanceof HTMLElement) ro.observe(tree);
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
  onTileClick,
}: {
  memorial: Memorial;
  members: FamilyMember[];
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
}) {
  const layout = buildFamilyTreeLayout(memorial, members);
  const hasContent = treeHasContent(layout);

  if (!hasContent && !interactive) {
    return (
      <p className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-stone-500">
        No family members added yet.
      </p>
    );
  }

  return (
    <div className="family-tree max-w-full overflow-x-auto overscroll-x-contain rounded-none border-y border-stone-200 bg-cream-50/50 px-3 py-6 sm:rounded-xl sm:border sm:px-4 sm:py-8">
      <p className="mb-3 text-center text-xs text-stone-400 sm:hidden">
        Swipe sideways to see more of the tree
      </p>
      {interactive && (
        <p className="mb-4 text-center text-sm text-stone-600">
          Click a person to <strong>edit birth order</strong> or add their{" "}
          <strong>partner</strong>, <strong>child</strong>, or{" "}
          <strong>sibling</strong>. Sibling children appear on hover.
        </p>
      )}

      {memorial.dateOfBirth && (
        <p className="mb-6 text-center text-sm text-stone-500">
          {formatLifeDates(memorial.dateOfBirth, memorial.dateOfPassing)}
        </p>
      )}

      <div className="family-tree-inner">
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
  );
}
