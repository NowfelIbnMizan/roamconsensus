import Link from "next/link";
import { BadgeCheck, ExternalLink, Heart, Info } from "lucide-react";
import { CreatorSocials } from "@/components/creator";
import type { CreatorLinks } from "@/lib/creator-links";
import { mailto } from "@/lib/contact";
import { youtubeId } from "@/lib/youtube";

type Creator = {
  handle: string;
  name: string;
  profileUrl?: string | null;
} & CreatorLinks;

/** The one-sentence version, for cards, captions and the footer. */
export function independentLine(name?: string) {
  return name
    ? `${name} is an independent creator, not affiliated with Creatour. Being featured here doesn't mean they endorse it. Their name, photos and logos belong to them.`
    : "Featured creators are independent and not affiliated with Creatour. Being featured doesn't mean they endorse it. Their names, photos and logos belong to them.";
}

/** Small print under a creator's name: the short version up front, the full sentence on the Credits page. */
export function CreatorNoticeLine({
  name,
  full = false,
  className = "",
}: {
  name?: string;
  /** The whole notice, for boxes where there's room. */
  full?: boolean;
  className?: string;
}) {
  return (
    <p className={`fine-print flex gap-1.5 ${className}`}>
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>
        {full
          ? independentLine(name)
          : name
            ? `${name} is independent. Not affiliated, not an endorsement.`
            : "Creators are independent, not affiliated with or endorsed by Creatour."}{" "}
        <Link href="/disclosure#credits" className="underline pointer-coarse:inline-block pointer-coarse:py-2">
          Credits
        </Link>
      </span>
    </p>
  );
}

/**
 * A boxed "go support them" panel: the independence notice, then their own links, so readers head to the creator's
 * platforms rather than stop here.
 */
export function SupportCreator({
  creator,
  sourceUrl,
  notice = true,
  className = "",
}: {
  creator: Creator;
  /** The original guide, when the box sits on one of their itineraries. */
  sourceUrl?: string | null;
  /** Off where the page already shows the independence note nearby. */
  notice?: boolean;
  className?: string;
}) {
  const home = sourceUrl ?? creator.websiteUrl ?? creator.profileUrl;
  // A route taken from a video gets "watch" wording; a blog or post keeps "read".
  const isVideo = !!youtubeId(sourceUrl);
  return (
    <aside
      aria-label={`Support ${creator.name}`}
      className={`rounded-2xl border border-dashed border-line-strong bg-card p-5 ${className}`}
    >
      <p className="flex items-center gap-2 font-semibold">
        <Heart className="size-4 text-accent-2" aria-hidden />
        Support {creator.name}
      </p>
      <p className="mt-2 text-sm">
        {isVideo
          ? `This is a summary. ${creator.name}'s own video shows every stop, with the stories and tips.`
          : sourceUrl
            ? `This is a summary. ${creator.name}'s own guide has the stories, photos and tips.`
            : `${creator.name} did the travelling and wrote these trips up.`}{" "}
        {isVideo
          ? "Watch, follow and share: it keeps their videos coming."
          : "Read, follow and share: it keeps their guides free."}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {home && (
          <a
            href={home}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-sm font-medium text-background"
          >
            {isVideo ? "Watch the original video" : sourceUrl ? "Read the original" : `Visit ${creator.name}`}{" "}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}
        <CreatorSocials creator={creator} />
      </div>
      {notice && (
        <CreatorNoticeLine
          name={creator.name}
          full
          className="mt-4 border-t border-line pt-3"
        />
      )}
    </aside>
  );
}

/** Who runs the site and how the routes are gathered, in the owner's own voice. */
export function FellowTraveller({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <aside
      className={`rounded-2xl border border-dashed border-line-strong bg-card p-5 ${className}`}
    >
      <p className="font-semibold">Made by a fellow traveller</p>
      <p className="mt-2 text-sm">
        Creatour is a one-person project by {name}. I travel a lot, and I love
        learning from travel creators. I collect itineraries they&apos;ve shared
        publicly online, summarise them, and put them side by side so travellers
        can see the places they don&apos;t miss. The creators are independent and haven&apos;t
        reviewed or endorsed this site. Picks, notes and &ldquo;my take&rdquo;
        comments are my own opinion. Their full guides are always better than my
        summary, so please read them, follow them and support their work.
      </p>
    </aside>
  );
}

/** Bottom of a creator page: the creator can email to fix, add to or remove their page. Admin > Creators turns it off. */
export function ClaimProfile({ name, className = "" }: { name: string; className?: string }) {
  return (
    <aside className={`flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-card p-5 ${className}`}>
      <BadgeCheck className="size-8 shrink-0 self-start text-accent" aria-hidden />
      <div className="min-w-0 flex-1 basis-64">
        <p className="font-semibold">Are you {name}? Claim this profile</p>
        <p className="mt-0.5 text-sm text-muted text-pretty">
          This page collects your public itineraries. Email us to add your photo, fix your bio or links, add a route, or
          take anything down.
        </p>
      </div>
      <a
        href={mailto(`Claim my Creatour profile: ${name}`)}
        className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-medium hover:border-accent hover:text-accent"
      >
        Claim profile
      </a>
    </aside>
  );
}
