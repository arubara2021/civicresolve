import { redirect } from "next/navigation";

/**
 * The API exposes passports under `/api/assets/:id`; the product surface is
 * `/passport/:id`. This alias keeps `/assets/:id` deep links (and the nav's
 * `/assets` matcher) working without a second copy of the passport screen.
 */
export default async function AssetAliasPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/passport/${id}`);
}
