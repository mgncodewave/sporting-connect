import { NextResponse, type NextRequest } from 'next/server';
import { uuidSchema } from '@sc/shared';
import { audit } from '@/lib/forms';
import { getOrgContext } from '@/lib/org/context';

/** Short-lived signed URL (5 min) after the database (RLS) has allowed reading this version. */
export async function GET(req: NextRequest, ctx: RouteContext<'/app/[orgId]/documents/[docId]/download'>) {
  const { orgId, docId } = await ctx.params;
  const versionId = req.nextUrl.searchParams.get('v') ?? '';
  if (!uuidSchema.safeParse(docId).success || !uuidSchema.safeParse(versionId).success) {
    return new NextResponse(null, { status: 404 });
  }
  const { supabase, org, can } = await getOrgContext(orgId);
  const { data: v } = await supabase
    .from('document_versions')
    .select('storage_path, original_name, scan_status')
    .eq('id', versionId)
    .eq('document_id', docId)
    .eq('organization_id', org.id)
    .maybeSingle();
  // Not yet approved: managers only, to check it (storage RLS enforces the same rule).
  if (!v || (v.scan_status !== 'clean' && !(v.scan_status === 'pending' && can('documents.write')))) {
    return new NextResponse(null, { status: 404 });
  }
  const { data, error } = await supabase.storage
    .from('documents')
    .createSignedUrl(v.storage_path, 300, { download: v.original_name });
  if (error || !data) {
    console.error(`[storage] sign failed: ${error?.name ?? 'unknown'}`);
    return new NextResponse(null, { status: 404 });
  }
  await audit(supabase, 'document.download', org.id);
  return NextResponse.redirect(data.signedUrl, 303);
}
