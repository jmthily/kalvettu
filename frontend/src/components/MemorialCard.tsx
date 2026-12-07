import Link from "next/link";
import type { Memorial } from "@/lib/types";
import { formatLifeDates } from "@/lib/utils";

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
    <div className="rounded-xl border border-stone-200 bg-cream-50 p-5 shadow-sm transition hover:border-maroon-200 hover:shadow-md">
      <div className="flex items-start gap-4">
        {memorial.profilePhotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={memorial.profilePhotoUrl}
            alt={memorial.fullName}
            className="h-16 w-16 rounded-full object-cover ring-2 ring-gold-200"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-maroon-100 font-serif text-xl text-maroon-700">
            {memorial.fullName.charAt(0)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <Link href={`/memorial/${memorial.slug}`} className="group block">
            <h3 className="font-serif text-lg font-semibold text-stone-900 group-hover:text-maroon-800">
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
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            <Link
              href={`/memorial/${memorial.slug}`}
              className="text-maroon-700 underline"
            >
              View page
            </Link>
            {can("memorial") && (
              <Link
                href={`/dashboard/memorials/${memorial.memorialId}/edit`}
                className="text-maroon-700 underline"
              >
                Edit memorial
              </Link>
            )}
            {can("family") && (
              <Link
                href={`/dashboard/memorials/${memorial.memorialId}/family`}
                className="text-maroon-700 underline"
              >
                Family tree
              </Link>
            )}
            {can("memorial") && (
              <Link
                href={`/dashboard/memorials/${memorial.memorialId}/events`}
                className="text-maroon-700 underline"
              >
                Events & RSVP
              </Link>
            )}
            {can("tributes") && (
              <>
                <Link
                  href={`/dashboard/memorials/${memorial.memorialId}/tributes`}
                  className="text-maroon-700 underline"
                >
                  Review tributes
                </Link>
                <Link
                  href={`/dashboard/memorials/${memorial.memorialId}/care`}
                  className="text-maroon-700 underline"
                >
                  Review care
                </Link>
              </>
            )}
            {can("media") && (
              <Link
                href={`/dashboard/memorials/${memorial.memorialId}/photos`}
                className="text-maroon-700 underline"
              >
                Media
              </Link>
            )}
            <Link
              href={`/memorial/${memorial.slug}#media`}
              className="text-maroon-700 underline"
            >
              View media
            </Link>
            <Link
              href={`/dashboard/memorials/${memorial.memorialId}/history`}
              className="text-maroon-700 underline"
            >
              History
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
