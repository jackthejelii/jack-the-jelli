import type { Metadata } from "next";
import Homepage from "@/features/homepage/components/Homepage";
import JsonLd from "@/features/seo/components/JsonLd";
import { getSettings } from "@/lib/settings";
import {
  organizationSchema,
  websiteSchema,
} from "@/features/seo/lib/structured-data";

/**
 * The title is `absolute` because it already carries the brand name.
 *
 * The canonical matters more here than anywhere: the homepage is what campaign
 * links, Instagram bio taps and QR codes all land on, and every one of them
 * arrives with a different query string attached.
 */
export const metadata: Metadata = {
  title: {
    absolute: "Handmade Faux Leather Wallets in Bangladesh | Jack The Jelli",
  },
  description:
    "Handmade faux leather wallets, made in Bangladesh, with cash on delivery anywhere in the country. Built for daily carry and a second look.",
  alternates: { canonical: "/" },
};

export default async function Home() {
  // The published contact facts are shop settings, so the Organization node is
  // built per render from them rather than from a module constant. Cached, so
  // the homepage keeps its static shell.
  const { contactEmail, contactPhone, instagram, address } =
    await getSettings();

  return (
    <>
      {/* The brand and the site as separate nodes, emitted once on the one page
          that is about the site rather than about a piece. Everything else
          references them by @id — see features/seo/lib/structured-data.ts. */}
      <JsonLd
        schema={organizationSchema({
          contactEmail,
          contactPhone,
          instagram,
          address,
        })}
      />
      <JsonLd schema={websiteSchema()} />
      <Homepage />
    </>
  );
}
