import Link from "next/link";
import type { Memorial } from "@/lib/types";
import { formatLifeDates } from "@/lib/utils";

const linkClass =
  "block w-full py-1.5 text-sm text-maroon-700 underline underline-offset-2 hover:text-maroon-800";

export function MemorialCard({
  memorial,
  permissions,
}: {
  memorial: Memorial;
  /** Page permissions for this memorial; undefined = show all (owner). */
  permissions?: string[];
}) {
  const can = (p: string) => !permissions || permissions.includes(p);
  return (
    <div className="rounded-xl border border-stone-200 bg-cream-50 p-4 shadow-sm transition hover:border-maroon-200 hover:shadow-md sm:p-5">
      <div className="flex items-start gap-3 sm:gap-4">
        {memorial.profilePhotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={memorial.profilePhotoUrl}
            alt={memorial.fullName}
            className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-gold-200 sm:h-16 sm:w-16"
          />
        ) : (
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-maroon-100 font-serif text-xl text-maroon-700 sm:h-16 sm:w-16">
            {memorial.fullName.charAt(0)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <Link href={`/memorial/${memorial.slug}`} className="group block">
            <h3 className="font-serif text-base font-semibold text-stone-900 group-hover:text-maroon-800 sm:text-lg">
              {memorial.fullName}
            </h3>
          </Link>
          {memorial.knownAs && (
            <p className="text-sm text-stone-500">Known as {memorial.knownAs}</p>
          )}
          <p className="mt-1 text-sm text-stone-600">
            {formatLifeDates(memorial.dateOfBirth, memorial.dateOfPassing)}
          </p>
          <p className="mt-2 text-xs capitalize text-stone-400">{memorial.privacyLevel}</p>
        </div>
      </div>

      <nav
        className="mt-4 flex flex-col divide-y divide-stone-200 border-t border-stone-200 pt-1"
        aria-label={`${memorial.fullName} actions`}
      >
        <Link href={`/memorial/${memorial.slug}`} className={linkClass}>
          View page
        </Link>
        {can("memorial") && (
          <Link
            href={`/dashboard/memorials/${memorial.memorialId}/edit`}
            className={linkClass}
          >
            Edit memorial
          </Link>
        )}
        {can("family") && (
          <Link
            href={`/dashboard/memorials/${memorial.memorialId}/family`}
            className={linkClass}
          >
            Family tree
          </Link>
        )}
        {can("memorial") && (
          <Link
            href={`/dashboard/memorials/${memorial.memorialId}/events`}
            className={linkClass}
          >
            Events & RSVP
          </Link>
        )}
        {can("tributes") && (
          <Link
            href={`/dashboard/memorials/${memorial.memorialId}/tributes`}
            className={linkClass}
          >
            Review tributes
          </Link>
        )}
        {(can("tributes") || can("care")) && (
          <Link
            href={`/dashboard/memorials/${memorial.memorialId}/care`}
            className={linkClass}
          >
            Review care
          </Link>
        )}
        {can("media") && (
          <Link
            href={`/dashboard/memorials/${memorial.memorialId}/photos`}
            className={linkClass}
          >
            Media
          </Link>
        )}
        {(can("memorial") || can("print")) && (
          <Link
            href={`/dashboard/memorials/${memorial.memorialId}/print`}
            className={linkClass}
          >
            Kalvettu
          </Link>
        )}
        <Link href={`/memorial/${memorial.slug}#media`} className={linkClass}>
          View media
        </Link>
        <Link
          href={`/dashboard/memorials/${memorial.memorialId}/history`}
          className={linkClass}
        >
          History
        </Link>
      </nav>
    </div>
  );
}
