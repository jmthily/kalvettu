"use client";

import Image from "next/image";
import type { FamilyMember, Memorial } from "@/lib/types";
import {
  buildFamilyTreeLayout,
  hasDeceasedParents,
  treeHasContent,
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
      <p className="family-tree-node__name">{name}</p>
      <p className="family-tree-node__label">{person.relationshipLabel ?? ""}</p>
      {!person.isLiving && !person.isMemorial && (
        <span className="family-tree-node__memory">In memory</span>
      )}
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

function GrandparentsRow({
  deceasedParents,
  partnerParents,
  hasPartner,
  showStem,
  interactive,
  selectedId,
  onTileClick,
}: {
  deceasedParents: ParentPair;
  partnerParents: ParentPair;
  hasPartner: boolean;
  showStem?: boolean;
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
}) {
  const hasDeceased =
    deceasedParents.father != null || deceasedParents.mother != null;
  const hasPartnerParents =
    partnerParents.father != null || partnerParents.mother != null;

  if (!hasDeceased && !hasPartnerParents) return null;

  return (
    <div className="family-tree-tier">
      <p className="mb-3 text-center text-xs font-medium uppercase tracking-wider text-stone-400">
        Parents
      </p>
      <div
        className={`flex flex-col items-center justify-center gap-6 sm:flex-row sm:gap-10 ${
          hasPartner && hasDeceased && hasPartnerParents ? "sm:items-start" : ""
        }`}
      >
        {hasDeceased && (
          <ParentPairRow
            label="Memorial person's parents"
            pair={deceasedParents}
            interactive={interactive}
            selectedId={selectedId}
            onTileClick={onTileClick}
          />
        )}
        {hasPartner && hasPartnerParents && hasDeceased && (
          <div className="hidden h-px w-8 bg-gold-300/60 sm:block sm:self-center" aria-hidden />
        )}
        {hasPartner && hasPartnerParents && (
          <ParentPairRow
            label="Partner's parents"
            pair={partnerParents}
            interactive={interactive}
            selectedId={selectedId}
            onTileClick={onTileClick}
          />
        )}
      </div>
      {showStem && <VerticalStem />}
    </div>
  );
}

function MemorialBranch({
  deceased,
  spouse,
  childNodes,
  interactive,
  selectedId,
  onTileClick,
}: {
  deceased: TreePerson;
  spouse: TreePerson | null;
  childNodes: SubtreeNode[];
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
}) {
  return (
    <div className="family-tree-branch-column family-tree-branch-column--memorial flex shrink-0 flex-col items-center">
      <CoupleRow
        left={deceased}
        right={spouse}
        leftVariant="memorial"
        interactive={interactive}
        selectedId={selectedId}
        onTileClick={onTileClick}
      />
      {childNodes.length > 0 && (
        <>
          <VerticalStem short />
          <div className="family-subtree-children family-subtree-children--descendants">
            {childNodes.map((node) => (
              <SubtreeBranch
                key={node.person.id}
                node={node}
                depth={1}
                interactive={interactive}
                selectedId={selectedId}
                onTileClick={onTileClick}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function SubtreeBranch({
  node,
  branchVariant = "default",
  depth = 0,
  interactive,
  selectedId,
  onTileClick,
}: {
  node: SubtreeNode;
  branchVariant?: "default" | "sibling";
  /** Descendant generation below the memorial/sibling generation. */
  depth?: number;
  interactive?: boolean;
  selectedId?: string | null;
  onTileClick?: (personId: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const leftVariant: NodeVariant =
    branchVariant === "sibling" ? "sibling" : "default";
  const descendantSize: NodeSize | undefined =
    depth === 1
      ? "child"
      : depth === 2
        ? "grandchild"
        : depth >= 3
          ? "great-grandchild"
          : undefined;

  return (
    <div
      className={`family-tree-branch-column flex shrink-0 flex-col items-center ${
        branchVariant === "sibling" ? "family-tree-branch-column--sibling" : ""
      }`}
    >
      <CoupleRow
        left={node.person}
        right={node.spouse}
        leftVariant={leftVariant}
        size={descendantSize}
        interactive={interactive}
        selectedId={selectedId}
        onTileClick={onTileClick}
      />
      {hasChildren && (
        <>
          <VerticalStem short />
          <div className="family-subtree-children family-subtree-children--descendants">
            {node.children.map((child) => (
              <SubtreeBranch
                key={child.person.id}
                node={child}
                depth={depth + 1}
                interactive={interactive}
                selectedId={selectedId}
                onTileClick={onTileClick}
              />
            ))}
          </div>
        </>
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
  const siblingCount = layout.parentsGenerationSlots.filter(
    (s) => s.kind === "sibling"
  ).length;

  if (!hasContent && !interactive) {
    return (
      <p className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-stone-500">
        No family members added yet.
      </p>
    );
  }

  return (
    <div className="family-tree overflow-x-auto rounded-xl border border-stone-200 bg-cream-50/50 px-3 py-8 sm:px-4">
      {interactive && (
        <p className="mb-4 text-center text-sm text-stone-600">
          Click a person to <strong>edit birth order</strong> or add their{" "}
          <strong>partner</strong>, <strong>child</strong>, or{" "}
          <strong>sibling</strong>.
        </p>
      )}

      {memorial.dateOfBirth && (
        <p className="mb-6 text-center text-sm text-stone-500">
          {formatLifeDates(memorial.dateOfBirth, memorial.dateOfPassing)}
        </p>
      )}

      <div className="family-tree-inner">
      <GrandparentsRow
        deceasedParents={layout.deceasedParents}
        partnerParents={layout.partnerParents}
        hasPartner={layout.spouse != null}
        showStem={hasDeceasedParents(layout)}
        interactive={interactive}
        selectedId={selectedId}
        onTileClick={onTileClick}
      />

      <div className="family-tree-tier">
        <p className="mb-3 text-center text-xs font-medium uppercase tracking-wider text-stone-400">
          {siblingCount > 0
            ? "Memorial person, partner & siblings"
            : layout.spouse
              ? "Memorial & partner"
              : "Memorial person"}
        </p>
        <div
          className={`family-subtree-children ${
            siblingCount > 0
              ? "family-subtree-children--parents-generation"
              : "family-subtree-children--single"
          }`}
        >
          {layout.parentsGenerationSlots.map((slot) =>
            slot.kind === "memorial" ? (
              <MemorialBranch
                key={`memorial-o${slot.order}`}
                deceased={slot.deceased}
                spouse={slot.spouse}
                childNodes={slot.children}
                interactive={interactive}
                selectedId={selectedId}
                onTileClick={onTileClick}
              />
            ) : (
              <SubtreeBranch
                key={`${slot.node.person.id}-o${slot.order}`}
                node={slot.node}
                branchVariant="sibling"
                interactive={interactive}
                selectedId={selectedId}
                onTileClick={onTileClick}
              />
            )
          )}
        </div>
      </div>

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
